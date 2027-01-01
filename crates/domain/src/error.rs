use thiserror::Error;

/// The only error vocabulary of the domain layer.
///
/// Infrastructure translates `NotFound` into `404`, `Conflict` into `409` and
/// validation variants into `422`; the domain itself never knows about HTTP.
#[derive(Debug, Error, Clone, PartialEq, Eq)]
pub enum DomainError {
    #[error("entity not found: {0}")]
    NotFound(String),

    /// The requested change would violate a uniqueness or lifecycle rule that
    /// the database also guards (e.g. enrolling twice, publishing an unreviewed
    /// lesson).
    #[error("conflict: {0}")]
    Conflict(String),

    #[error("invalid state transition for {entity}: {from} -> {to}")]
    InvalidTransition {
        entity: &'static str,
        from: &'static str,
        to: &'static str,
    },

    #[error("invariant violated: {0}")]
    Invariant(String),

    #[error("value required: {field}")]
    MissingField { field: &'static str },

    #[error("bounded value out of range: {field} must be between {min} and {max}")]
    OutOfRange {
        field: &'static str,
        min: i64,
        max: i64,
    },

    #[error("validation failed: {field}: {message}")]
    Validation {
        field: &'static str,
        message: &'static str,
    },
}

impl DomainError {
    /// `true` when the error represents an optimistic-concurrency clash, so
    /// the transaction may legitimately retry after refreshing the row.
    #[must_use]
    pub fn is_conflict(&self) -> bool {
        matches!(self, Self::Conflict(_) | Self::InvalidTransition { .. })
    }
}
