//! Application layer: use-case orchestration and the ports it depends on.
//!
//! It knows the domain and pure policy crates, never Axum, SQLx or Dioxus.
//! Adapters (infrastructure, HTTP) implement the traits declared here.

pub mod auth;
pub mod catalog;
pub mod clock;
pub mod error;
pub mod learning;
pub mod ports;
pub mod profile;
pub mod review;
pub mod time;
pub mod tokens;

pub use clock::{Clock, SystemClock};
pub use error::AppError;
pub use tokens::{AccessToken, RefreshSecret};
