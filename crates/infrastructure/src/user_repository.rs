//! `UserRepository` over PostgreSQL.

use chrono::{DateTime, Utc};
use lingua_application::AppError;
use lingua_application::ports::{PortFuture, TokenConsumeResult, UserRepository};
use lingua_domain::identity::{User, UserStatus};
use lingua_domain::value::Email;
use sqlx::Row as _;
use sqlx::postgres::PgPool;
use uuid::Uuid;

use crate::database::map_sqlx_error;

/// SQL-backed user persistence. Every query lists its columns explicitly: a
/// `SELECT *` would start returning `password_hash` into view objects.
pub struct PgUserRepository {
    pool: PgPool,
}

impl PgUserRepository {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

/// The column list shared by the read queries, kept in one place so a new
/// column cannot be forgotten in one of them.
const USER_COLUMNS: &str = "id, email, status, email_verified_at, failed_login_count, \
                           locked_until, created_at, deleted_at";

fn status_from_str(raw: &str) -> Result<UserStatus, AppError> {
    match raw {
        "pending_verification" => Ok(UserStatus::PendingVerification),
        "active" => Ok(UserStatus::Active),
        "suspended" => Ok(UserStatus::Suspended),
        "deleted" => Ok(UserStatus::Deleted),
        other => Err(AppError::internal(std::io::Error::other(format!(
            "unknown user status in database: {other}"
        )))),
    }
}

fn row_to_user(row: &sqlx::postgres::PgRow) -> Result<User, AppError> {
    let id: Uuid = row.try_get("id").map_err(map_sqlx_error)?;
    let email_raw: String = row.try_get("email").map_err(map_sqlx_error)?;
    let email = Email::parse(&email_raw).map_err(AppError::Domain)?;
    let status = status_from_str(&row.try_get::<String, _>("status").map_err(map_sqlx_error)?)?;
    User::restore(
        id,
        email,
        status,
        row.try_get("email_verified_at").map_err(map_sqlx_error)?,
        u16::try_from(
            row.try_get::<i16, _>("failed_login_count")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(0),
        row.try_get("locked_until").map_err(map_sqlx_error)?,
        row.try_get("created_at").map_err(map_sqlx_error)?,
        row.try_get("deleted_at").map_err(map_sqlx_error)?,
    )
    .map_err(AppError::Domain)
}

impl UserRepository for PgUserRepository {
    fn find_by_email(&self, email: &Email) -> PortFuture<'_, Option<User>> {
        let pool = self.pool.clone();
        let email = email.as_str().to_owned();
        Box::pin(async move {
            let sql = format!(
                "SELECT {USER_COLUMNS} FROM users \
                 WHERE email_normalized = lower(btrim($1)) AND deleted_at IS NULL"
            );
            let row = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(email)
                .fetch_optional(&pool)
                .await
                .map_err(map_sqlx_error)?;
            row.as_ref().map(row_to_user).transpose()
        })
    }

    fn find_by_id(&self, user_id: Uuid) -> PortFuture<'_, Option<User>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!("SELECT {USER_COLUMNS} FROM users WHERE id = $1");
            let row = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(user_id)
                .fetch_optional(&pool)
                .await
                .map_err(map_sqlx_error)?;
            row.as_ref().map(row_to_user).transpose()
        })
    }

    fn password_hash(&self, user_id: Uuid) -> PortFuture<'_, Option<String>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query("SELECT password_hash FROM users WHERE id = $1")
                .bind(user_id)
                .fetch_optional(&pool)
                .await
                .map_err(map_sqlx_error)?;
            row.map(|r| r.try_get("password_hash").map_err(map_sqlx_error))
                .transpose()
        })
    }

    fn create(&self, user: &User, password_hash: &str, display_name: &str) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        let id = user.id();
        let email = user.email().as_str().to_owned();
        let status = user.status().as_str();
        let created_at = user.created_at();
        let hash = password_hash.to_owned();
        let display_name = display_name.trim().to_owned();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            sqlx::query(
                "INSERT INTO users (id, email, password_hash, status, created_at) \
                 VALUES ($1, $2, $3, $4, $5)",
            )
            .bind(id)
            .bind(&email)
            .bind(&hash)
            .bind(status)
            .bind(created_at)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            // A user without a profile is invisible in the admin list, so the
            // row is created in the same transaction.
            sqlx::query("INSERT INTO user_profiles (user_id, display_name) VALUES ($1, $2)")
                .bind(id)
                .bind(display_name)
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            tx.commit().await.map_err(map_sqlx_error)
        })
    }

    fn update(&self, user: &User) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        let id = user.id();
        let status = user.status().as_str();
        let email_verified_at = user.email_verified_at();
        let failed = i16::try_from(user.failed_login_count()).unwrap_or(i16::MAX);
        let locked_until = user.locked_until();
        let deleted_at = user.deleted_at();
        Box::pin(async move {
            sqlx::query(
                "UPDATE users SET status = $2, email_verified_at = $3, \
                 failed_login_count = $4, locked_until = $5, deleted_at = $6 \
                 WHERE id = $1",
            )
            .bind(id)
            .bind(status)
            .bind(email_verified_at)
            .bind(failed)
            .bind(locked_until)
            .bind(deleted_at)
            .execute(&pool)
            .await
            .map(|_| ())
            .map_err(map_sqlx_error)
        })
    }

    fn create_verification_token(
        &self,
        user_id: Uuid,
        token_hash: &[u8],
        expires_at: DateTime<Utc>,
    ) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        let token_hash = token_hash.to_vec();
        Box::pin(async move {
            sqlx::query(
                "INSERT INTO email_verifications (id, user_id, email, token_hash, expires_at) \
                 SELECT $1, $2, email, $3, $4 FROM users WHERE id = $2",
            )
            .bind(Uuid::now_v7())
            .bind(user_id)
            .bind(&token_hash)
            .bind(expires_at)
            .execute(&pool)
            .await
            .map(|_| ())
            .map_err(map_sqlx_error)
        })
    }

    fn consume_verification_token(
        &self,
        token_hash: &[u8],
        now: DateTime<Utc>,
    ) -> PortFuture<'_, TokenConsumeResult> {
        let pool = self.pool.clone();
        let token_hash = token_hash.to_vec();
        Box::pin(async move {
            // Single statement: mark consumed only if still valid, returning
            // the owner. Two concurrent verifies cannot both win.
            let row = sqlx::query(
                "UPDATE email_verifications SET consumed_at = $2 \
                 WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > $2 \
                 RETURNING user_id",
            )
            .bind(&token_hash)
            .bind(now)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            if let Some(row) = row {
                let user_id: Uuid = row.try_get("user_id").map_err(map_sqlx_error)?;
                return Ok(TokenConsumeResult::Consumed(user_id));
            }
            let expired = sqlx::query(
                "SELECT (expires_at <= $2) AS expired FROM email_verifications \
                 WHERE token_hash = $1 AND consumed_at IS NULL",
            )
            .bind(&token_hash)
            .bind(now)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            match expired {
                Some(row) if row.try_get::<bool, _>("expired").map_err(map_sqlx_error)? => {
                    Ok(TokenConsumeResult::Expired)
                }
                _ => Ok(TokenConsumeResult::NotFound),
            }
        })
    }

    fn display_name(&self, user_id: Uuid) -> PortFuture<'_, Option<String>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query("SELECT display_name FROM user_profiles WHERE user_id = $1")
                .bind(user_id)
                .fetch_optional(&pool)
                .await
                .map_err(map_sqlx_error)?;
            row.map(|r| r.try_get("display_name").map_err(map_sqlx_error))
                .transpose()
        })
    }

    fn create_password_reset_token(
        &self,
        user_id: Uuid,
        token_hash: &[u8],
        expires_at: DateTime<Utc>,
    ) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        let token_hash = token_hash.to_vec();
        Box::pin(async move {
            sqlx::query(
                "INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) \
                 VALUES ($1, $2, $3, $4)",
            )
            .bind(Uuid::now_v7())
            .bind(user_id)
            .bind(&token_hash)
            .bind(expires_at)
            .execute(&pool)
            .await
            .map(|_| ())
            .map_err(map_sqlx_error)
        })
    }

    fn consume_password_reset_token(
        &self,
        token_hash: &[u8],
        now: DateTime<Utc>,
    ) -> PortFuture<'_, TokenConsumeResult> {
        let pool = self.pool.clone();
        let token_hash = token_hash.to_vec();
        Box::pin(async move {
            let row = sqlx::query(
                "UPDATE password_reset_tokens SET consumed_at = $2 \
                 WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > $2 \
                 RETURNING user_id",
            )
            .bind(&token_hash)
            .bind(now)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            if let Some(row) = row {
                let user_id: Uuid = row.try_get("user_id").map_err(map_sqlx_error)?;
                return Ok(TokenConsumeResult::Consumed(user_id));
            }
            let expired = sqlx::query(
                "SELECT (expires_at <= $2) AS expired FROM password_reset_tokens \
                 WHERE token_hash = $1 AND consumed_at IS NULL",
            )
            .bind(&token_hash)
            .bind(now)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            match expired {
                Some(row) if row.try_get::<bool, _>("expired").map_err(map_sqlx_error)? => {
                    Ok(TokenConsumeResult::Expired)
                }
                _ => Ok(TokenConsumeResult::NotFound),
            }
        })
    }

    fn update_password_hash(&self, user_id: Uuid, password_hash: &str) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        let password_hash = password_hash.to_owned();
        Box::pin(async move {
            let result = sqlx::query(
                "UPDATE users SET password_hash = $2, failed_login_count = 0, \
                 locked_until = NULL WHERE id = $1 AND deleted_at IS NULL",
            )
            .bind(user_id)
            .bind(&password_hash)
            .execute(&pool)
            .await
            .map_err(map_sqlx_error)?;
            if result.rows_affected() == 0 {
                return Err(AppError::Domain(lingua_domain::DomainError::NotFound(
                    "user".to_owned(),
                )));
            }
            Ok(())
        })
    }
}
