//! System information endpoints: version and build metadata.

use axum::routing::get;
use axum::{Json, Router};
use serde::Serialize;
use utoipa::ToSchema;

/// Version reported by `/system/version`.
///
/// Populated at link time from the crate version; build metadata (git sha) is
/// added by the CI workflow when available.
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct Version {
    pub name: &'static str,
    pub version: &'static str,
}

#[utoipa::path(get, path = "/system/version", tag = "system", responses(
    (status = 200, description = "Server version")
))]
pub(crate) async fn version() -> Json<Version> {
    Json(Version {
        name: env!("CARGO_PKG_NAME"),
        version: env!("CARGO_PKG_VERSION"),
    })
}

pub fn router() -> Router<crate::AppState> {
    Router::new().route("/system/version", get(version))
}
