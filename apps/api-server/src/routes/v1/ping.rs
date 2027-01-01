//! `/api/v1/ping` â€” the endpoint integration tests use to assert the router
//! and the OpenAPI document load end to end.

use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct PingResponse {
    pub pong: bool,
    pub server_time: String,
}

#[utoipa::path(get, path = "/api/v1/ping", tag = "system", responses(
    (status = 200, description = "The API is reachable", body = PingResponse)
))]
pub(crate) async fn ping() -> Json<PingResponse> {
    Json(PingResponse {
        pong: true,
        server_time: chrono::Utc::now().to_rfc3339(),
    })
}

pub fn router() -> Router<crate::AppState> {
    Router::new().route("/ping", get(ping))
}
