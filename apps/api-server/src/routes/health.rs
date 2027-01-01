//! Liveness and readiness probes.
//!
//! `/health/live` answers as soon as the process is up (used by the
//! orchestrator to restart a wedged process). `/health/ready` reports true
//! only when every hard dependency â€” notably the database â€” answers a cheap
//! query. Returning a lie here would put traffic on a broken pod.

use axum::extract::State;
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};
use serde::Serialize;

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub(crate) struct Live {
    status: &'static str,
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub(crate) struct Ready {
    ready: bool,
    #[serde(skip_serializing_if = "std::option::Option::is_none")]
    detail: Option<String>,
}

pub fn router() -> Router<crate::AppState> {
    Router::new()
        .route("/health/live", get(live))
        .route("/health/ready", get(ready))
}

/// Liveness: the process is running.
#[utoipa::path(get, path = "/health/live", tag = "system", responses(
    (status = 200, description = "The process is alive")
))]
pub(crate) async fn live() -> Json<Live> {
    Json(Live { status: "ok" })
}

/// Readiness: hard dependencies answer.
///
/// When the database URL is not configured (e.g. an unconfigured developer
/// environment) this reports *not ready* rather than pretending success, so a
/// false green probe cannot mask a missing dependency.
#[utoipa::path(get, path = "/health/ready", tag = "system", responses(
    (status = 200, description = "All dependencies answer"),
    (status = 503, description = "A dependency is unreachable")
))]
pub(crate) async fn ready(State(state): State<crate::AppState>) -> impl IntoResponse {
    match state.config().database_url.as_deref() {
        None => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(Ready {
                ready: false,
                detail: Some("database_url is not configured".to_owned()),
            }),
        ),
        Some(url) => match sqlx::postgres::PgPoolOptions::new()
            .max_connections(2)
            .acquire_timeout(std::time::Duration::from_secs(2))
            .connect(url)
            .await
        {
            Ok(pool) => {
                let ping = sqlx::query("SELECT 1").execute(&pool).await;
                pool.close().await;
                match ping {
                    Ok(_) => (
                        StatusCode::OK,
                        Json(Ready {
                            ready: true,
                            detail: None,
                        }),
                    ),
                    Err(_) => (
                        StatusCode::SERVICE_UNAVAILABLE,
                        Json(Ready {
                            ready: false,
                            detail: Some("database did not answer".to_owned()),
                        }),
                    ),
                }
            }
            Err(_) => (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(Ready {
                    ready: false,
                    detail: Some("database is unreachable".to_owned()),
                }),
            ),
        },
    }
}
