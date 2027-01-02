//! End-to-end assertions over the real router.
//!
//! These tests build the same `Router` that `run()` serves, so a handler that
//! is registered but unreachable (or a probe that lies) fails here instead of
//! in production.

use axum::body::Body;
use axum::http::{Request, StatusCode};
use lingua_app::{AppState, Config, app};
use tower::ServiceExt as _;
use utoipa::OpenApi as _;

fn test_app() -> axum::Router {
    app(AppState::new(Config::for_tests()))
}

async fn get(uri: &str) -> (StatusCode, String) {
    let response = test_app()
        .oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = response.status();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    (status, String::from_utf8_lossy(&bytes).to_string())
}

#[tokio::test]
async fn ping_answers_with_pong() {
    let (status, body) = get("/api/v1/ping").await;
    assert_eq!(status, StatusCode::OK);
    let value: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert_eq!(value["pong"], true);
    assert!(value["server_time"].as_str().is_some_and(|s| !s.is_empty()));
}

#[tokio::test]
async fn liveness_is_ok() {
    let (status, body) = get("/health/live").await;
    assert_eq!(status, StatusCode::OK);
    assert!(body.contains("\"ok\""));
}

/// The database is not configured in tests, so readiness must report 503
/// rather than a green probe over a missing dependency.
#[tokio::test]
async fn readiness_refuses_to_lie_without_a_database() {
    let (status, body) = get("/health/ready").await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
    let value: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert_eq!(value["ready"], false);
    assert!(value["detail"].as_str().is_some_and(|d| !d.is_empty()));
}

/// Unimplemented endpoints must be absent, not stubbed with fake data.
#[tokio::test]
async fn unimplemented_endpoints_are_not_mounted() {
    assert_eq!(get("/api/v1/languages").await.0, StatusCode::NOT_FOUND);
}

/// Auth routes are mounted, but without a database in the state they answer
/// 503 (honest "unavailable"), never placeholder success.
#[tokio::test]
async fn auth_without_a_database_reports_unavailable() {
    let response = test_app()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/auth/login")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"email":"a@b.co","password":"correct horse battery"}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
}

#[tokio::test]
async fn version_endpoint_reports_the_crate() {
    let (status, body) = get("/system/version").await;
    assert_eq!(status, StatusCode::OK);
    let value: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert_eq!(value["name"], "lingua-app");
    assert_eq!(value["version"], env!("CARGO_PKG_VERSION"));
}

/// Every mounted route must appear in the OpenAPI document; a handler with an
/// annotation that was never listed in `#[openapi(paths(...))]` silently
/// disappears from the published contract.
#[test]
fn openapi_document_lists_every_mounted_route() {
    let document = lingua_app::openapi::ApiDoc::openapi();
    let paths = &document.paths;
    for expected in [
        "/health/live",
        "/health/ready",
        "/system/version",
        "/api/v1/ping",
        "/api/v1/auth/register",
        "/api/v1/auth/verify-email",
        "/api/v1/auth/resend-verification",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
        "/api/v1/auth/me",
        "/api/v1/languages",
        "/api/v1/courses",
        "/api/v1/courses/{course_id}",
        "/api/v1/lessons/{lesson_id}",
        "/api/v1/courses/{course_id}/enroll",
        "/api/v1/lessons/{lesson_id}/attempts",
        "/api/v1/me/enrollments",
        "/api/v1/me/progress",
        "/api/v1/me/profile",
        "/api/v1/me/password",
        "/api/v1/review/summary",
        "/api/v1/review/due",
        "/api/v1/review/suspended",
        "/api/v1/review/{card_id}/grade",
        "/api/v1/review/{card_id}/suspend",
        "/api/v1/review/{card_id}/resume",
    ] {
        assert!(
            paths.paths.contains_key(expected),
            "`{expected}` is mounted but missing from the OpenAPI document"
        );
    }
}

#[test]
fn openapi_document_declares_problem_details() {
    let document = lingua_app::openapi::ApiDoc::openapi();
    let schemas = document.components.expect("components").schemas;
    assert!(schemas.contains_key("ProblemDetails"));
    assert!(schemas.contains_key("VocabularyItemView"));
    assert!(schemas.contains_key("LessonBlockView"));
    assert!(schemas.contains_key("ReviewCardView"));
}
