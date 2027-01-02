use chrono::DateTime;
use lingua_domain::DomainError;
use thiserror::Error;

/// Failure vocabulary of the application layer.
///
/// The HTTP adapter maps each variant to one status code in exactly one place,
/// so a new variant cannot leak a different status from a different handler.
#[derive(Debug, Error)]
pub enum AppError {
    #[error(transparent)]
    Domain(#[from] DomainError),

    /// Deliberately identical for unknown email and wrong password.
    #[error("invalid credentials")]
    InvalidCredentials,

    #[error("account is locked until {until}")]
    AccountLocked { until: DateTime<chrono::Utc> },

    #[error("too many requests; retry in {retry_after_seconds} seconds")]
    RateLimited { retry_after_seconds: i64 },

    #[error("email is not verified")]
    EmailNotVerified,

    #[error("token is invalid")]
    InvalidToken,

    #[error("token has expired")]
    TokenExpired,

    #[error("unauthenticated")]
    Unauthenticated,

    #[error("forbidden")]
    Forbidden,

    #[error("conflict: {0}")]
    Conflict(String),

    /// A dependency (database, SMTP, storage) is unavailable or not configured.
    /// Callers must surface this honestly rather than pretending success.
    #[error("service unavailable: {0}")]
    Unavailable(&'static str),

    #[error("internal error")]
    Internal(#[source] Box<dyn std::error::Error + Send + Sync>),
}

impl AppError {
    /// Wraps an internal error without leaking it into the response body.
    pub fn internal(error: impl std::error::Error + Send + Sync + 'static) -> Self {
        Self::Internal(Box::new(error))
    }

    /// Whether the client may retry the same request unchanged.
    #[must_use]
    pub fn is_retryable(&self) -> bool {
        matches!(self, Self::Unavailable(_) | Self::Internal(_))
    }
}
