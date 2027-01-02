//! Authentication use cases: registration, email verification, login,
//! refresh, logout, password reset and password change.

use std::sync::Arc;

use lingua_domain::identity::{User, UserStatus};
use lingua_domain::value::Email;
use lingua_domain::{DomainError, NewId};

use crate::clock::Clock;
use crate::error::AppError;
use crate::ports::{
    EmailMessage, EmailSender, IssuedSession, PasswordHasher, RateLimiter, SessionStore,
    TokenConsumeResult, UserRepository,
};

/// Policy knobs that belong to configuration, not to the domain.
#[derive(Debug, Clone)]
pub struct AuthPolicy {
    pub max_login_attempts: u16,
    pub lockout_minutes: i64,
    pub email_verification_ttl_minutes: i64,
    pub password_reset_ttl_minutes: i64,
    /// Requests allowed per identifier per window on auth endpoints. `0`
    /// disables the limiter (useful in tests that pin other behaviour).
    pub rate_limit_per_minute: u32,
    pub rate_limit_window_seconds: i64,
}

impl Default for AuthPolicy {
    fn default() -> Self {
        Self {
            max_login_attempts: 5,
            lockout_minutes: 15,
            email_verification_ttl_minutes: 24 * 60,
            password_reset_ttl_minutes: 60,
            rate_limit_per_minute: 10,
            rate_limit_window_seconds: 60,
        }
    }
}

/// Collaborators of every auth use case.
#[derive(Clone)]
pub struct AuthDeps {
    pub users: Arc<dyn UserRepository>,
    pub hasher: Arc<dyn PasswordHasher>,
    pub sessions: Arc<dyn SessionStore>,
    pub clock: Arc<dyn Clock>,
    pub email: Arc<dyn EmailSender>,
    pub rate_limiter: Option<Arc<dyn RateLimiter>>,
    pub web_app_url: String,
    pub policy: AuthPolicy,
}

/// Password rules enforced server-side at registration and reset.
///
/// Minimum 12 characters, at most 128 bytes. Strength meters are a UX
/// concern; the server only enforces what it can verify deterministically.
pub fn validate_password(password: &str) -> Result<(), AppError> {
    if password.chars().count() < 12 {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must be at least 12 characters",
        }));
    }
    if password.len() > 128 {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must be at most 128 bytes",
        }));
    }
    if password.trim().is_empty() {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must not be blank",
        }));
    }
    Ok(())
}

fn require_email_sender(deps: &AuthDeps) -> Result<(), AppError> {
    if deps.email.is_configured() {
        Ok(())
    } else {
        Err(AppError::Unavailable("email"))
    }
}

async fn enforce_rate_limit(
    deps: &AuthDeps,
    action: &str,
    identifier: &str,
) -> Result<(), AppError> {
    if deps.policy.rate_limit_per_minute == 0 {
        return Ok(());
    }
    let Some(limiter) = &deps.rate_limiter else {
        return Ok(());
    };
    let digest = crate::tokens::hash_secret(&identifier.trim().to_lowercase());
    let key = format!("auth:{action}:{}", crate::tokens::hex_encode(&digest));
    let outcome = limiter
        .consume(
            &key,
            deps.policy.rate_limit_per_minute,
            deps.policy.rate_limit_window_seconds,
            deps.clock.now(),
        )
        .await?;
    if outcome.allowed {
        Ok(())
    } else {
        Err(AppError::RateLimited {
            retry_after_seconds: outcome.retry_after_seconds,
        })
    }
}

fn web_link(deps: &AuthDeps, path: &str, token: &str) -> String {
    format!(
        "{}{}?token={}",
        deps.web_app_url.trim_end_matches('/'),
        path,
        token
    )
}

fn verification_email(to: &str, link: &str, ttl_minutes: i64) -> EmailMessage {
    let hours = (ttl_minutes + 59) / 60;
    EmailMessage {
        to: to.to_owned(),
        subject: "Verifikasi email Lingua".to_owned(),
        text_body: format!(
            "Halo!\n\nBuka tautan berikut untuk memverifikasi emailmu dan mengaktifkan akun Lingua:\n{link}\n\nTautan berlaku selama {hours} jam. Jika kamu tidak membuat akun, abaikan email ini.\n"
        ),
        html_body: Some(format!(
            "<p>Halo!</p><p>Buka tautan berikut untuk memverifikasi emailmu dan mengaktifkan akun Lingua:</p><p><a href=\"{link}\">{link}</a></p><p>Tautan berlaku selama {hours} jam. Jika kamu tidak membuat akun, abaikan email ini.</p>"
        )),
    }
}

fn password_reset_email(to: &str, link: &str, ttl_minutes: i64) -> EmailMessage {
    let minutes = ttl_minutes.max(1);
    EmailMessage {
        to: to.to_owned(),
        subject: "Atur ulang password Lingua".to_owned(),
        text_body: format!(
            "Halo!\n\nKami menerima permintaan untuk mengatur ulang password akun Lingua kamu.\nBuka tautan berikut:\n{link}\n\nTautan berlaku selama {minutes} menit dan hanya bisa dipakai sekali. Jika kamu tidak meminta ini, abaikan email ini.\n"
        ),
        html_body: Some(format!(
            "<p>Halo!</p><p>Kami menerima permintaan untuk mengatur ulang password akun Lingua kamu. Buka tautan berikut:</p><p><a href=\"{link}\">{link}</a></p><p>Tautan berlaku selama {minutes} menit dan hanya bisa dipakai sekali. Jika kamu tidak meminta ini, abaikan email ini.</p>"
        )),
    }
}

/// Registers a pending user and sends the verification email. No session is
/// issued until the email is verified.
pub async fn register(
    deps: &AuthDeps,
    email: &str,
    password: &str,
    display_name: &str,
) -> Result<User, AppError> {
    let email = Email::parse(email)?;
    validate_password(password)?;
    let display_name = display_name.trim();
    if display_name.is_empty() {
        return Err(AppError::Domain(DomainError::MissingField {
            field: "display_name",
        }));
    }
    if display_name.chars().count() > 80 {
        return Err(validation("display_name", "must be at most 80 characters"));
    }
    require_email_sender(deps)?;
    if deps.users.find_by_email(&email).await?.is_some() {
        return Err(AppError::Conflict("email already registered".into()));
    }
    let user = User::new(NewId::generate().into_uuid(), email, deps.clock.now());
    let hash = deps.hasher.hash(password).await?;
    deps.users.create(&user, &hash, display_name).await?;
    send_verification_email(deps, &user).await?;
    Ok(user)
}

/// Creates a one-time verification token for a user. The plaintext is handed
/// to the email job; the database keeps only its SHA-256.
pub async fn issue_email_verification(
    deps: &AuthDeps,
    user: &User,
    ttl: chrono::Duration,
) -> Result<String, AppError> {
    let token = crate::tokens::generate_opaque_token();
    let hash = crate::tokens::hash_secret(&token);
    deps.users
        .create_verification_token(user.id(), &hash, deps.clock.now() + ttl)
        .await?;
    Ok(token)
}

/// Issues a fresh verification token and sends the verification email.
pub async fn send_verification_email(deps: &AuthDeps, user: &User) -> Result<(), AppError> {
    require_email_sender(deps)?;
    let ttl = chrono::Duration::minutes(deps.policy.email_verification_ttl_minutes.max(1));
    let token = issue_email_verification(deps, user, ttl).await?;
    let link = web_link(deps, "/verify-email", &token);
    deps.email
        .send(verification_email(
            user.email().as_str(),
            &link,
            deps.policy.email_verification_ttl_minutes,
        ))
        .await
}

/// Re-sends a verification link if the account exists and is still pending.
/// Always succeeds from the caller's point of view to avoid account probing.
pub async fn resend_verification(deps: &AuthDeps, email: &str) -> Result<(), AppError> {
    require_email_sender(deps)?;
    enforce_rate_limit(deps, "resend", email.trim()).await?;
    let Ok(email) = Email::parse(email) else {
        return Ok(());
    };
    let Some(user) = deps.users.find_by_email(&email).await? else {
        return Ok(());
    };
    if user.status() == UserStatus::PendingVerification {
        send_verification_email(deps, &user).await?;
    }
    Ok(())
}

/// Verifies an email from its token and activates the account.
pub async fn verify_email(deps: &AuthDeps, token: &str) -> Result<User, AppError> {
    if token.trim().is_empty() {
        return Err(AppError::InvalidToken);
    }
    let hash = crate::tokens::hash_secret(token.trim());
    let user_id = match deps
        .users
        .consume_verification_token(&hash, deps.clock.now())
        .await?
    {
        TokenConsumeResult::Consumed(id) => id,
        TokenConsumeResult::Expired => return Err(AppError::TokenExpired),
        TokenConsumeResult::NotFound => return Err(AppError::InvalidToken),
    };
    let mut user = deps
        .users
        .find_by_id(user_id)
        .await?
        .ok_or(AppError::InvalidToken)?;
    if user.status() != UserStatus::Active {
        user.verify_email(deps.clock.now())?;
        deps.users.update(&user).await?;
    }
    Ok(user)
}

/// Starts a password reset. Always returns success for valid or unknown
/// addresses (anti-enumeration); rate limiting still applies.
pub async fn forgot_password(deps: &AuthDeps, email: &str) -> Result<(), AppError> {
    require_email_sender(deps)?;
    enforce_rate_limit(deps, "forgot", email.trim()).await?;
    let Ok(email) = Email::parse(email) else {
        return Ok(());
    };
    let Some(user) = deps.users.find_by_email(&email).await? else {
        return Ok(());
    };
    let token = crate::tokens::generate_opaque_token();
    let hash = crate::tokens::hash_secret(&token);
    let ttl = chrono::Duration::minutes(deps.policy.password_reset_ttl_minutes.max(1));
    deps.users
        .create_password_reset_token(user.id(), &hash, deps.clock.now() + ttl)
        .await?;
    let link = web_link(deps, "/reset-password", &token);
    deps.email
        .send(password_reset_email(
            user.email().as_str(),
            &link,
            deps.policy.password_reset_ttl_minutes,
        ))
        .await
}

/// Completes a password reset: consumes the single-use token, stores the new
/// hash and revokes every active session.
pub async fn reset_password(
    deps: &AuthDeps,
    token: &str,
    new_password: &str,
) -> Result<(), AppError> {
    validate_password(new_password)?;
    if token.trim().is_empty() {
        return Err(AppError::InvalidToken);
    }
    let now = deps.clock.now();
    let hash = crate::tokens::hash_secret(token.trim());
    let user_id = match deps.users.consume_password_reset_token(&hash, now).await? {
        TokenConsumeResult::Consumed(id) => id,
        TokenConsumeResult::Expired => return Err(AppError::TokenExpired),
        TokenConsumeResult::NotFound => return Err(AppError::InvalidToken),
    };
    let new_hash = deps.hasher.hash(new_password).await?;
    deps.users.update_password_hash(user_id, &new_hash).await?;
    deps.sessions
        .revoke_user_sessions(user_id, None, "password_change", now)
        .await
}

/// Verifies credentials and opens a session.
///
/// Anti-enumeration: an unknown email still performs a dummy hash check, and
/// both "unknown user" and "wrong password" surface as `InvalidCredentials`.
pub async fn login(
    deps: &AuthDeps,
    email: &str,
    password: &str,
    device_label: Option<&str>,
) -> Result<IssuedSession, AppError> {
    let email = Email::parse(email)?;
    enforce_rate_limit(deps, "login", email.as_str()).await?;
    let now = deps.clock.now();
    let Some(mut user) = deps.users.find_by_email(&email).await? else {
        // Burn comparable time so response timing does not reveal existence.
        let _ = deps.hasher.verify(password, DUMMY_HASH).await;
        return Err(AppError::InvalidCredentials);
    };

    if user.is_locked(now) {
        return Err(AppError::AccountLocked {
            until: user
                .locked_until()
                .unwrap_or_else(|| now + chrono::Duration::minutes(deps.policy.lockout_minutes)),
        });
    }

    let stored_hash = deps
        .users
        .password_hash(user.id())
        .await?
        .ok_or(AppError::InvalidCredentials)?;
    if !deps.hasher.verify(password, &stored_hash).await? {
        user.register_failed_login(
            deps.policy.max_login_attempts,
            chrono::Duration::minutes(deps.policy.lockout_minutes),
            now,
        );
        deps.users.update(&user).await?;
        return Err(AppError::InvalidCredentials);
    }
    if !user.status().can_authenticate() {
        return match user.status() {
            UserStatus::PendingVerification => Err(AppError::EmailNotVerified),
            _ => Err(AppError::Forbidden),
        };
    }
    user.register_successful_login(now);
    deps.users.update(&user).await?;
    deps.sessions.issue(user.id(), device_label, now).await
}

/// Changes a password from inside the app. Requires the current password and
/// revokes every other session, keeping the caller's session alive.
pub async fn change_password(
    deps: &AuthDeps,
    user_id: uuid::Uuid,
    current_session_id: Option<uuid::Uuid>,
    current_password: &str,
    new_password: &str,
) -> Result<(), AppError> {
    validate_password(new_password)?;
    let stored_hash = deps
        .users
        .password_hash(user_id)
        .await?
        .ok_or(AppError::InvalidCredentials)?;
    if !deps.hasher.verify(current_password, &stored_hash).await? {
        return Err(validation("current_password", "is incorrect"));
    }
    let new_hash = deps.hasher.hash(new_password).await?;
    deps.users.update_password_hash(user_id, &new_hash).await?;
    deps.sessions
        .revoke_user_sessions(
            user_id,
            current_session_id,
            "password_change",
            deps.clock.now(),
        )
        .await
}

/// Exchanges a refresh token for a rotated pair.
pub async fn refresh(deps: &AuthDeps, refresh_token: &str) -> Result<IssuedSession, AppError> {
    if refresh_token.is_empty() {
        return Err(AppError::Unauthenticated);
    }
    deps.sessions.rotate(refresh_token, deps.clock.now()).await
}

/// Ends one session. Idempotent: revoking twice is a no-op.
pub async fn logout(deps: &AuthDeps, session_id: uuid::Uuid) -> Result<(), AppError> {
    deps.sessions
        .revoke(session_id, "logout", deps.clock.now())
        .await
}

fn validation(field: &'static str, message: &'static str) -> AppError {
    AppError::Domain(DomainError::Validation { field, message })
}

/// Fixed Argon2id hash of a throwaway password used only to equalize timing on
/// unknown emails. Not a secret and not a credential.
const DUMMY_HASH: &str = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$5m5Q5Y9l6V8vB0m3F7Yx0m6m0m1Z5G0b5q5mW9xH2sM";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_policy() {
        assert!(validate_password("short").is_err());
        assert!(validate_password("            ").is_err());
        assert!(validate_password("correct horse battery staple").is_ok());
        assert!(validate_password(&"a".repeat(129)).is_err());
    }

    #[test]
    fn email_templates_include_the_hashed_link() {
        let message = verification_email(
            "learner@example.com",
            "http://localhost:8081/verify-email?token=abc",
            90,
        );
        assert_eq!(message.to, "learner@example.com");
        assert!(
            message
                .text_body
                .contains("http://localhost:8081/verify-email?token=abc")
        );
        assert!(message.text_body.contains("2 jam"));
        let reset = password_reset_email(
            "learner@example.com",
            "http://localhost:8081/reset-password?token=xyz",
            60,
        );
        assert!(reset.text_body.contains("reset-password?token=xyz"));
        assert!(reset.text_body.contains("60 menit"));
    }
}
