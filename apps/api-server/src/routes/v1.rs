//! Versioned API root.
//!
//! Handlers live in dedicated modules under `v1/`; this file only composes
//! them so the version prefix is applied in exactly one place.

use axum::Router;

pub mod account;
pub mod languages;
pub mod learning;
pub mod ping;
pub mod review;

pub fn router() -> Router<crate::AppState> {
    Router::new()
        .merge(ping::router())
        .merge(languages::router())
}
