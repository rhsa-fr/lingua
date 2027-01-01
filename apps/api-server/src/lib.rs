//! Lingua API server library.
//!
//! `main.rs` is a thin shell; everything here is testable without a process.
//! Routers are assembled from small modules so a handler can never be mounted
//! without its error type and its OpenAPI entry.

pub mod config;
pub mod error;
pub mod openapi;
pub mod routes;
pub mod state;

use std::net::SocketAddr;

use axum::Router;
use axum::http::header::{AUTHORIZATION, CONTENT_TYPE};
use axum::http::{HeaderValue, Method};
use tokio::net::TcpListener;
use tower_http::cors::CorsLayer;
use tracing_subscriber::EnvFilter;

pub use config::Config;
pub use error::ApiError;
pub use state::AppState;

/// Initializes structured logging from `RUST_LOG` / `LOG_LEVEL`.
///
/// Called once per process; a second call is a no-op (the global subscriber
/// can only be set once), which keeps tests from panicking.
pub fn init_tracing() {
    let filter = EnvFilter::try_from_env("RUST_LOG")
        .or_else(|_| EnvFilter::try_new("info"))
        .unwrap_or_else(|_| EnvFilter::new("info"));
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();
}

/// Builds the full application router.
///
/// Kept as a free function so integration tests can construct the same router
/// with a test state instead of binding a port.
pub fn app(state: AppState) -> Router {
    // Browser clients are a separate origin in development (:8081). Only the
    // configured origins are allowed; credentials travel as a bearer header,
    // so cookies are not enabled here.
    let origins: Vec<HeaderValue> = state
        .config()
        .cors_allowed_origins
        .iter()
        .filter_map(|origin| origin.parse().ok())
        .collect();
    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers([CONTENT_TYPE, AUTHORIZATION]);

    let api = Router::new()
        .merge(routes::health::router())
        .merge(routes::system::router())
        .merge(routes::auth::router());
    // Learning routes are mounted only when their dependencies exist, so a
    // database-less process answers 404 instead of pretending the catalog is
    // empty.
    let v1 = if state.learning().is_some() {
        routes::v1::router().merge(routes::v1::learning::router())
    } else {
        routes::v1::router()
    };
    api.nest("/api/v1", v1)
        .merge(openapi::router())
        .with_state(state)
        .layer(cors)
}

/// Binds the configured address and serves until shutdown.
pub async fn run(config: Config) -> anyhow::Result<()> {
    let addr: SocketAddr = config.bind_addr.parse()?;

    // The database is optional in development, mandatory in production. When
    // present, migrations run before the first request is served.
    let state = match config.database_url.clone() {
        Some(url) => {
            let database =
                lingua_infrastructure::Database::connect(&url, config.database_max_connections)
                    .await?;
            database.migrate().await?;
            let pool = database.pool().clone();
            let auth = &config.auth;
            let users =
                std::sync::Arc::new(lingua_infrastructure::PgUserRepository::new(pool.clone()));
            let hasher = std::sync::Arc::new(lingua_infrastructure::Argon2PasswordHasher::new(
                lingua_authentication::Argon2Config {
                    memory_kib: auth.argon2_memory_kib,
                    iterations: auth.argon2_iterations,
                    parallelism: auth.argon2_parallelism,
                },
            ));
            let sessions = std::sync::Arc::new(lingua_infrastructure::PgSessionStore::new(
                pool.clone(),
                lingua_infrastructure::session_store::SessionTtl {
                    access: chrono::Duration::seconds(auth.access_token_ttl_seconds),
                    refresh: chrono::Duration::seconds(auth.refresh_token_ttl_seconds),
                },
            ));
            let clock = std::sync::Arc::new(lingua_infrastructure::hasher::SystemClock);
            let learning_policy = lingua_application::learning::LearningPolicy {
                xp_per_correct: config.learning.xp_per_correct,
                xp_lesson_completion: config.learning.xp_lesson_completion,
                xp_perfect_bonus: config.learning.xp_perfect_bonus,
                xp_first_completion: config.learning.xp_first_completion,
                daily_goal_xp: config.learning.daily_goal_xp,
                level_xp_step: config.learning.level_xp_step,
            };
            AppState::with_auth(config, users, hasher, sessions, clock.clone()).with_learning(
                std::sync::Arc::new(lingua_infrastructure::PgLearningRepository::new(pool)),
                clock,
                learning_policy,
            )
        }
        None => AppState::new(config),
    };

    let listener = TcpListener::bind(addr).await?;
    tracing::info!(%addr, "Lingua API listening");
    axum::serve(listener, app(state))
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

/// Resolves on Ctrl+C so in-flight requests can finish before exit.
async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("shutdown signal received");
}
