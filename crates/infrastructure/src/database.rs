//! Database pool, migrations and error translation.

use std::time::Duration;

use lingua_application::AppError;
use sqlx::postgres::{PgPool, PgPoolOptions};

/// Embedded migrations. The directory is compiled into the binary so a
/// deployment cannot start against a schema it was not built for.
pub static MIGRATOR: sqlx::migrate::Migrator = sqlx::migrate!("../../migrations");

/// Thin wrapper so the API state holds one concrete pool type.
#[derive(Debug, Clone)]
pub struct Database {
    pool: PgPool,
}

impl Database {
    /// Connects with bounded retries and a short acquire timeout: a missing
    /// database must fail readiness, not hang the request.
    pub async fn connect(url: &str, max_connections: u32) -> Result<Self, AppError> {
        let pool = PgPoolOptions::new()
            .max_connections(max_connections)
            .acquire_timeout(Duration::from_secs(5))
            .connect(url)
            .await
            .map_err(AppError::internal)?;
        Ok(Self { pool })
    }

    /// Applies pending migrations. Run once at startup, before serving.
    pub async fn migrate(&self) -> Result<(), AppError> {
        MIGRATOR.run(&self.pool).await.map_err(AppError::internal)
    }

    #[must_use]
    pub fn pool(&self) -> &PgPool {
        &self.pool
    }

    /// Cheap liveness query for the readiness probe.
    pub async fn ping(&self) -> Result<(), AppError> {
        sqlx::query("SELECT 1")
            .execute(&self.pool)
            .await
            .map(|_| ())
            .map_err(AppError::internal)
    }
}

/// Translates a SQLx error into the application vocabulary.
///
/// Unique violations are a client-visible conflict; everything else is
/// internal so SQL text and constraint names never reach a response body.
pub fn map_sqlx_error(error: sqlx::Error) -> AppError {
    if let Some(db) = error.as_database_error()
        && db.is_unique_violation()
    {
        return AppError::Conflict("resource already exists".to_owned());
    }
    AppError::internal(error)
}
