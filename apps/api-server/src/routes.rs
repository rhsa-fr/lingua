//! Route modules, grouped by domain and version.
//!
//! Each submodule exposes a `router()` that takes no state parameter — state
//! is injected at the top level in `lib.rs` — so mounting a module never
//! forgets its error type or its OpenAPI annotation.

pub mod auth;
pub mod health;
pub mod system;
pub mod v1;
