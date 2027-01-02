//! The one error type every handler returns.
//!
//! Mapping from application errors to HTTP happens here and nowhere else, so
//! the same failure cannot produce 401 from one handler and 403 from another.

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use lingua_api_contracts::ProblemDetails;
use lingua_application::AppError;

#[derive(Debug)]
pub enum ApiError {
    /// A domain or application error, mapped by variant.
    App(AppError),
    /// Malformed JSON body, wrong content type, bad path parameter.
    BadRequest { detail: String },
    /// Request body exceeded the configured limit.
    PayloadTooLarge,
    /// No route matched.
    NotFound,
}

impl From<AppError> for ApiError {
    fn from(error: AppError) -> Self {
        Self::App(error)
    }
}

impl From<lingua_domain::DomainError> for ApiError {
    fn from(error: lingua_domain::DomainError) -> Self {
        Self::App(AppError::Domain(error))
    }
}

impl ApiError {
    /// Status and problem details for this error, computed once.
    fn problem(&self) -> (StatusCode, ProblemDetails) {
        match self {
            Self::App(app) => match app {
                AppError::InvalidCredentials | AppError::Unauthenticated => (
                    StatusCode::UNAUTHORIZED,
                    ProblemDetails::new(
                        "unauthenticated",
                        "Unauthorized",
                        401,
                        "The request requires valid credentials.",
                    ),
                ),
                AppError::Forbidden => (
                    StatusCode::FORBIDDEN,
                    ProblemDetails::new(
                        "forbidden",
                        "Forbidden",
                        403,
                        "You do not have permission to perform this action.",
                    ),
                ),
                AppError::AccountLocked { .. } => (
                    StatusCode::TOO_MANY_REQUESTS,
                    ProblemDetails::new(
                        "account_locked",
                        "Too Many Requests",
                        429,
                        "Too many failed sign-in attempts. Try again later.",
                    ),
                ),
                AppError::RateLimited { .. } => (
                    StatusCode::TOO_MANY_REQUESTS,
                    ProblemDetails::new(
                        "rate_limited",
                        "Too Many Requests",
                        429,
                        "Too many requests. Try again later.",
                    ),
                ),
                AppError::InvalidToken => (
                    StatusCode::BAD_REQUEST,
                    ProblemDetails::new(
                        "invalid_token",
                        "Bad Request",
                        400,
                        "The token is invalid.",
                    ),
                ),
                AppError::TokenExpired => (
                    StatusCode::GONE,
                    ProblemDetails::new(
                        "token_expired",
                        "Gone",
                        410,
                        "The token has expired. Request a new one.",
                    ),
                ),
                AppError::EmailNotVerified => (
                    StatusCode::FORBIDDEN,
                    ProblemDetails::new(
                        "email_not_verified",
                        "Forbidden",
                        403,
                        "Verify your email address before signing in.",
                    ),
                ),
                AppError::Conflict(message) => (
                    StatusCode::CONFLICT,
                    ProblemDetails::new("conflict", "Conflict", 409, message),
                ),
                AppError::Unavailable(_) => (
                    StatusCode::SERVICE_UNAVAILABLE,
                    ProblemDetails::new(
                        "service_unavailable",
                        "Service Unavailable",
                        503,
                        "A required service is not available right now.",
                    ),
                ),
                AppError::Domain(domain) => map_domain(domain),
                AppError::Internal(_) => (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    ProblemDetails::internal(),
                ),
            },
            Self::BadRequest { detail } => (
                StatusCode::BAD_REQUEST,
                ProblemDetails::new("bad_request", "Bad Request", 400, detail),
            ),
            Self::PayloadTooLarge => (
                StatusCode::PAYLOAD_TOO_LARGE,
                ProblemDetails::new(
                    "payload_too_large",
                    "Payload Too Large",
                    413,
                    "The request body exceeds the configured limit.",
                ),
            ),
            Self::NotFound => (
                StatusCode::NOT_FOUND,
                ProblemDetails::new(
                    "not_found",
                    "Not Found",
                    404,
                    "The resource does not exist.",
                ),
            ),
        }
    }
}

fn map_domain(domain: &lingua_domain::DomainError) -> (StatusCode, ProblemDetails) {
    use lingua_domain::DomainError;
    match domain {
        DomainError::NotFound(what) => (
            StatusCode::NOT_FOUND,
            ProblemDetails::new(
                "not_found",
                "Not Found",
                404,
                &format!("{what} was not found"),
            ),
        ),
        DomainError::Conflict(message) => (
            StatusCode::CONFLICT,
            ProblemDetails::new("conflict", "Conflict", 409, message),
        ),
        DomainError::InvalidTransition { entity, from, to } => (
            StatusCode::CONFLICT,
            ProblemDetails::new(
                "invalid_transition",
                "Conflict",
                409,
                &format!("{entity} cannot move from {from} to {to}"),
            ),
        ),
        DomainError::Validation { field, message } => {
            let mut errors = std::collections::BTreeMap::new();
            errors.insert((*field).to_owned(), vec![(*message).to_owned()]);
            let mut problem =
                ProblemDetails::new("validation_failed", "Unprocessable Entity", 422, message);
            problem.errors = Some(errors);
            (StatusCode::UNPROCESSABLE_ENTITY, problem)
        }
        DomainError::MissingField { field } => (
            StatusCode::UNPROCESSABLE_ENTITY,
            ProblemDetails::new(
                "validation_failed",
                "Unprocessable Entity",
                422,
                &format!("{field} is required"),
            ),
        ),
        DomainError::OutOfRange { field, min, max } => (
            StatusCode::UNPROCESSABLE_ENTITY,
            ProblemDetails::new(
                "validation_failed",
                "Unprocessable Entity",
                422,
                &format!("{field} must be between {min} and {max}"),
            ),
        ),
        DomainError::Invariant(_) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            ProblemDetails::internal(),
        ),
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        if let Self::App(AppError::Internal(ref source)) = self {
            // Logged with a correlation id by the trace layer; never serialized.
            tracing::error!(error = %source, "internal server error");
        }
        let retry_after = match &self {
            Self::App(AppError::RateLimited {
                retry_after_seconds,
            }) => Some((*retry_after_seconds).max(1)),
            Self::App(AppError::AccountLocked { until }) => {
                let seconds = (*until - chrono::Utc::now()).num_seconds().max(1);
                Some(seconds)
            }
            _ => None,
        };
        let (status, problem) = self.problem();
        let mut response = (status, Json(problem)).into_response();
        if let Some(seconds) = retry_after
            && let Ok(value) = axum::http::HeaderValue::from_str(&seconds.to_string())
        {
            response
                .headers_mut()
                .insert(axum::http::header::RETRY_AFTER, value);
        }
        response
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The response body the error produces.
    async fn body_of(error: ApiError) -> (StatusCode, String) {
        let response = error.into_response();
        let status = response.status();
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap_or_default();
        (status, String::from_utf8_lossy(&body).to_string())
    }

    #[tokio::test]
    async fn status_mapping_is_stable() {
        let cases: [(ApiError, u16); 6] = [
            (AppError::Unauthenticated.into(), 401),
            (AppError::InvalidCredentials.into(), 401),
            (AppError::Forbidden.into(), 403),
            (AppError::EmailNotVerified.into(), 403),
            (ApiError::NotFound, 404),
            (ApiError::PayloadTooLarge, 413),
        ];
        for (error, expected) in cases {
            assert_eq!(body_of(error).await.0, expected);
        }
    }

    #[tokio::test]
    async fn domain_validation_yields_422_with_field_errors() {
        let (status, body) = body_of(ApiError::from(AppError::Domain(
            lingua_domain::DomainError::Validation {
                field: "email",
                message: "must contain @",
            },
        )))
        .await;
        assert_eq!(status, 422);
        assert!(body.contains("email"));
        assert!(body.contains("must contain @"));
    }

    #[tokio::test]
    async fn internal_errors_never_expose_the_source() {
        let secret = "connection refused: postgres://user:hunter2@db";
        let error = ApiError::from(AppError::internal(std::io::Error::other(secret)));
        let (status, body) = body_of(error).await;
        assert_eq!(status, 500);
        assert!(!body.contains("hunter2"));
        assert!(!body.contains("postgres://"));
        assert!(body.contains("internal_error"));
    }
}
