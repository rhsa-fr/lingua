//! Lingua core domain model.
//!
//! This crate contains entities, value objects and invariants only. It must not
//! depend on any framework (Axum, Dioxus, SQLx, Tokio, ...) so the same rules can
//! be exercised by unit tests, the API server and the WASM client.

pub mod catalog;
pub mod content;
pub mod error;
pub mod gamification;
pub mod identity;
pub mod ids;
pub mod learning;
pub mod progress;
pub mod review;
pub mod value;

pub use error::DomainError;
pub use ids::{IdempotencyKey, NewId};
