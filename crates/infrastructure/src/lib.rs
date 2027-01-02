//! Infrastructure adapters implementing the ports declared by
//! `lingua-application`.
//!
//! Nothing here is reachable from the domain; adapters may depend on SQLx,
//! HTTP clients and the filesystem, and they translate those failures into
//! `AppError` at the boundary.

pub mod database;
pub mod email;
pub mod hasher;
pub mod learning_repository;
pub mod profile_repository;
pub mod rate_limiter;
pub mod review_repository;
pub mod session_store;
pub mod tokens;
pub mod user_repository;

pub use database::Database;
pub use email::{
    InMemoryEmailSender, OutboxEmailSender, SmtpEmailSender, SmtpSettings, UnconfiguredEmailSender,
};
pub use hasher::Argon2PasswordHasher;
pub use learning_repository::PgLearningRepository;
pub use profile_repository::PgProfileRepository;
pub use rate_limiter::PgRateLimiter;
pub use review_repository::PgReviewRepository;
pub use session_store::PgSessionStore;
pub use user_repository::PgUserRepository;
