//! `/api/v1/languages` â€” the public language catalog.
//!
//! Reads only active languages, ordered by the editorial `sort_order`. The
//! handler is a thin shell: SQL lives in the infrastructure repository once the
//! database pool is wired into the state (see `docs/03-database`).

use axum::Router;

/// Mounted under `/api/v1`. The catalog endpoint is added together with the
/// database pool in the same vertical slice, so this module never ships an
/// endpoint that returns fake data.
pub fn router() -> Router<crate::AppState> {
    Router::new()
}
