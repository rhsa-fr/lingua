//! Outbound email adapters behind the `EmailSender` port.
//!
//! Three implementations exist for concrete environments:
//! * `SmtpEmailSender` — real SMTP delivery (STARTTLS, implicit TLS or plain).
//! * `OutboxEmailSender` — local development mailbox that writes `.eml` files
//!   to a directory, mirroring the Mailpit idea without requiring Docker.
//! * `InMemoryEmailSender` — deterministic capture for integration tests.
//!
//! `UnconfiguredEmailSender` reports `is_configured() == false`, so callers
//! surface "email unavailable" instead of pretending a message was sent.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use lingua_application::AppError;
use lingua_application::ports::{EmailMessage, EmailSender, PortFuture};

/// Plain capture adapter used by tests and as a safe default in `AppState`.
#[derive(Debug, Clone, Default)]
pub struct InMemoryEmailSender {
    messages: Arc<Mutex<Vec<EmailMessage>>>,
}

impl InMemoryEmailSender {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Snapshot of every message sent so far, in order.
    #[must_use]
    pub fn messages(&self) -> Vec<EmailMessage> {
        self.messages
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone()
    }
}

impl EmailSender for InMemoryEmailSender {
    fn is_configured(&self) -> bool {
        true
    }

    fn send(&self, message: EmailMessage) -> PortFuture<'_, ()> {
        Box::pin(async move {
            self.messages
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
                .push(message);
            Ok(())
        })
    }
}

/// Adapter that honestly reports email as unavailable.
#[derive(Debug, Clone, Copy, Default)]
pub struct UnconfiguredEmailSender;

impl EmailSender for UnconfiguredEmailSender {
    fn is_configured(&self) -> bool {
        false
    }

    fn send(&self, _message: EmailMessage) -> PortFuture<'_, ()> {
        Box::pin(async { Err(AppError::Unavailable("email")) })
    }
}

/// Local development mailbox: writes each message as a `.eml` file.
#[derive(Debug, Clone)]
pub struct OutboxEmailSender {
    directory: PathBuf,
    from: String,
}

impl OutboxEmailSender {
    #[must_use]
    pub fn new(directory: impl Into<PathBuf>, from: impl Into<String>) -> Self {
        Self {
            directory: directory.into(),
            from: from.into(),
        }
    }
}

impl EmailSender for OutboxEmailSender {
    fn is_configured(&self) -> bool {
        true
    }

    fn send(&self, message: EmailMessage) -> PortFuture<'_, ()> {
        let directory = self.directory.clone();
        let from = self.from.clone();
        Box::pin(async move {
            let body = message.text_body.clone();
            let html = message.html_body.clone();
            let subject = message.subject.clone();
            let to = message.to.clone();
            let filename = format!(
                "{}-{}.eml",
                chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default(),
                uuid::Uuid::now_v7()
            );
            tokio::task::spawn_blocking(move || -> std::io::Result<()> {
                std::fs::create_dir_all(&directory)?;
                let mut content = String::new();
                content.push_str(&format!("From: {from}\r\n"));
                content.push_str(&format!("To: {to}\r\n"));
                content.push_str(&format!("Subject: {subject}\r\n"));
                content.push_str("MIME-Version: 1.0\r\n");
                content.push_str("Content-Type: text/plain; charset=utf-8\r\n");
                content.push_str(&format!("X-Lingua-Dev-Mail: true\r\n\r\n{body}\r\n"));
                if let Some(html) = html {
                    content.push_str("\r\n--- text/html alternative ---\r\n");
                    content.push_str(&html);
                    content.push('\n');
                }
                std::fs::write(directory.join(filename), content)
            })
            .await
            .map_err(|error| AppError::internal(std::io::Error::other(error.to_string())))?
            .map_err(AppError::internal)
        })
    }
}

/// SMTP settings read from environment configuration.
#[derive(Debug, Clone)]
pub struct SmtpSettings {
    pub host: String,
    pub port: u16,
    pub username: Option<String>,
    pub password: Option<String>,
    pub from: String,
    /// `none`, `starttls` or `implicit`.
    pub tls_mode: String,
}

/// Real SMTP delivery via lettre over Tokio.
pub struct SmtpEmailSender {
    transport: lettre::AsyncSmtpTransport<lettre::Tokio1Executor>,
    from: lettre::message::Mailbox,
}

impl std::fmt::Debug for SmtpEmailSender {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("SmtpEmailSender(<redacted>)")
    }
}

impl SmtpEmailSender {
    pub fn new(settings: SmtpSettings) -> Result<Self, String> {
        use lettre::AsyncSmtpTransport;
        use lettre::Tokio1Executor;
        use lettre::transport::smtp::authentication::Credentials;

        let from = settings
            .from
            .parse::<lettre::message::Mailbox>()
            .map_err(|error| format!("invalid SMTP_FROM_ADDRESS: {error}"))?;

        let builder = match settings.tls_mode.trim().to_ascii_lowercase().as_str() {
            "none" => AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&settings.host),
            "starttls" => AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&settings.host)
                .map_err(|error| format!("invalid SMTP STARTTLS configuration: {error}"))?,
            "implicit" => AsyncSmtpTransport::<Tokio1Executor>::relay(&settings.host)
                .map_err(|error| format!("invalid SMTP TLS configuration: {error}"))?,
            other => {
                return Err(format!(
                    "invalid SMTP_TLS_MODE `{other}` (expected none, starttls or implicit)"
                ));
            }
        };
        let mut builder = builder.port(settings.port);
        if let Some(username) = settings.username.filter(|value| !value.is_empty()) {
            let password = settings.password.unwrap_or_default();
            builder = builder.credentials(Credentials::new(username, password));
        }
        Ok(Self {
            transport: builder.build(),
            from,
        })
    }
}

impl EmailSender for SmtpEmailSender {
    fn is_configured(&self) -> bool {
        true
    }

    fn send(&self, message: EmailMessage) -> PortFuture<'_, ()> {
        let transport = self.transport.clone();
        let from = self.from.clone();
        Box::pin(async move {
            use lettre::AsyncTransport as _;
            use lettre::message::MultiPart;

            let to = message
                .to
                .parse::<lettre::message::Mailbox>()
                .map_err(|_| AppError::internal(std::io::Error::other("invalid recipient")))?;
            let builder = lettre::Message::builder()
                .from(from)
                .to(to)
                .subject(message.subject.clone());
            let email = match &message.html_body {
                Some(html) => builder
                    .multipart(MultiPart::alternative_plain_html(
                        message.text_body.clone(),
                        html.clone(),
                    ))
                    .map_err(|error| {
                        AppError::internal(std::io::Error::other(error.to_string()))
                    })?,
                None => builder.body(message.text_body.clone()).map_err(|error| {
                    AppError::internal(std::io::Error::other(error.to_string()))
                })?,
            };
            // Keep the warning free of recipient addresses and message bodies.
            transport.send(email).await.map_err(|error| {
                tracing::warn!(error = %error, "smtp delivery failed");
                AppError::Unavailable("email")
            })?;
            Ok(())
        })
    }
}
