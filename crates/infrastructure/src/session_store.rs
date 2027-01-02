//! `SessionStore` over PostgreSQL: session rows plus refresh-token families.
//!
//! Only token hashes are persisted. Rotation consumes the presented refresh
//! token atomically; a replay of an already-consumed token revokes the whole
//! family (theft mitigation described in `database-design.md` §10.2).

use chrono::{DateTime, Duration, Utc};
use lingua_application::AppError;
use lingua_application::ports::{IssuedSession, PortFuture, SessionStore};
use sqlx::Row as _;
use sqlx::postgres::PgPool;
use uuid::Uuid;

use crate::database::map_sqlx_error;
use crate::tokens::{generate_token, hash_token};

/// How long an issued pair lives. Configuration owns the real values; these
/// are the documented defaults from `.env.example`.
#[derive(Debug, Clone, Copy)]
pub struct SessionTtl {
    pub access: Duration,
    pub refresh: Duration,
}

impl Default for SessionTtl {
    fn default() -> Self {
        Self {
            access: Duration::minutes(15),
            refresh: Duration::days(30),
        }
    }
}

pub struct PgSessionStore {
    pool: PgPool,
    ttl: SessionTtl,
}

impl PgSessionStore {
    #[must_use]
    pub fn new(pool: PgPool, ttl: SessionTtl) -> Self {
        Self { pool, ttl }
    }

    /// Inserts a session and its first refresh token inside the caller's
    /// transaction, returning the plaintext pair to hand to the client.
    async fn issue_in(
        tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        user_id: Uuid,
        device_label: Option<&str>,
        now: DateTime<Utc>,
        ttl: SessionTtl,
    ) -> Result<IssuedSession, AppError> {
        let session_id = Uuid::now_v7();
        let access_token = generate_token();
        let refresh_token = generate_token();
        let access_expires_at = now + ttl.access;
        let refresh_expires_at = now + ttl.refresh;

        sqlx::query(
            "INSERT INTO sessions (id, user_id, token_hash, created_at, last_seen_at, expires_at) \
             VALUES ($1, $2, $3, $4, $4, $5)",
        )
        .bind(session_id)
        .bind(user_id)
        .bind(hash_token(&access_token))
        .bind(now)
        .bind(access_expires_at)
        .execute(&mut **tx)
        .await
        .map_err(map_sqlx_error)?;

        sqlx::query(
            "INSERT INTO refresh_tokens \
             (id, user_id, session_id, family_id, token_hash, issued_at, expires_at, device_label) \
             VALUES ($1, $2, $3, $1, $4, $5, $6, $7)",
        )
        .bind(Uuid::now_v7())
        .bind(user_id)
        .bind(session_id)
        .bind(hash_token(&refresh_token))
        .bind(now)
        .bind(refresh_expires_at)
        .bind(device_label)
        .execute(&mut **tx)
        .await
        .map_err(map_sqlx_error)?;

        Ok(IssuedSession {
            session_id,
            user_id,
            access_token,
            refresh_token,
            access_expires_at,
            refresh_expires_at,
        })
    }
}

impl SessionStore for PgSessionStore {
    fn issue(
        &self,
        user_id: Uuid,
        device_label: Option<&str>,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, IssuedSession> {
        let pool = self.pool.clone();
        let ttl = self.ttl;
        let device_label = device_label.map(str::to_owned);
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            let issued =
                Self::issue_in(&mut tx, user_id, device_label.as_deref(), now, ttl).await?;
            tx.commit().await.map_err(map_sqlx_error)?;
            Ok(issued)
        })
    }

    fn rotate(&self, refresh_token: &str, now: DateTime<Utc>) -> PortFuture<'_, IssuedSession> {
        let pool = self.pool.clone();
        let ttl = self.ttl;
        let token_hash = hash_token(refresh_token);
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            // Consume atomically: only an unused, unrevoked, unexpired row wins.
            // `FOR UPDATE` serializes two clients racing the same token.
            let row = sqlx::query(
                "SELECT id, user_id, session_id, family_id, expires_at, device_label, used_at, revoked_at \
                 FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE",
            )
            .bind(&token_hash)
            .fetch_optional(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            let Some(row) = row else {
                return Err(AppError::Unauthenticated);
            };
            let family_id: Uuid = row.try_get("family_id").map_err(map_sqlx_error)?;
            let used_at: Option<DateTime<Utc>> = row.try_get("used_at").map_err(map_sqlx_error)?;
            let revoked_at: Option<DateTime<Utc>> =
                row.try_get("revoked_at").map_err(map_sqlx_error)?;
            let expires_at: DateTime<Utc> = row.try_get("expires_at").map_err(map_sqlx_error)?;

            if used_at.is_some() || revoked_at.is_some() {
                // Replay: two parties hold this token. Kill the family.
                sqlx::query(
                    "UPDATE refresh_tokens SET revoked_at = $2 \
                     WHERE family_id = $1 AND revoked_at IS NULL",
                )
                .bind(family_id)
                .bind(now)
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
                tx.commit().await.map_err(map_sqlx_error)?;
                return Err(AppError::Unauthenticated);
            }
            if expires_at <= now {
                return Err(AppError::Unauthenticated);
            }

            let user_id: Uuid = row.try_get("user_id").map_err(map_sqlx_error)?;
            let session_id: Uuid = row.try_get("session_id").map_err(map_sqlx_error)?;
            let device_label: Option<String> =
                row.try_get("device_label").map_err(map_sqlx_error)?;
            let old_id: Uuid = row.try_get("id").map_err(map_sqlx_error)?;

            let access_token = generate_token();
            let new_refresh = generate_token();
            let access_expires_at = now + ttl.access;
            let refresh_expires_at = now + ttl.refresh;
            let new_id = Uuid::now_v7();

            sqlx::query(
                "INSERT INTO refresh_tokens \
                 (id, user_id, session_id, family_id, token_hash, issued_at, expires_at, device_label) \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
            )
            .bind(new_id)
            .bind(user_id)
            .bind(session_id)
            .bind(family_id)
            .bind(hash_token(&new_refresh))
            .bind(now)
            .bind(refresh_expires_at)
            .bind(&device_label)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "UPDATE refresh_tokens SET used_at = $2, replaced_by_id = $3 WHERE id = $1",
            )
            .bind(old_id)
            .bind(now)
            .bind(new_id)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "UPDATE sessions SET token_hash = $2, last_seen_at = $3, expires_at = $4 \
                 WHERE id = $1",
            )
            .bind(session_id)
            .bind(hash_token(&access_token))
            .bind(now)
            .bind(access_expires_at)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            tx.commit().await.map_err(map_sqlx_error)?;

            Ok(IssuedSession {
                session_id,
                user_id,
                access_token,
                refresh_token: new_refresh,
                access_expires_at,
                refresh_expires_at,
            })
        })
    }

    fn revoke(
        &self,
        session_id: Uuid,
        reason: &'static str,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            sqlx::query(
                "UPDATE sessions SET revoked_at = $2, revoke_reason = $3 \
                 WHERE id = $1 AND revoked_at IS NULL",
            )
            .bind(session_id)
            .bind(now)
            .bind(reason)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            sqlx::query(
                "UPDATE refresh_tokens SET revoked_at = $2 \
                 WHERE session_id = $1 AND revoked_at IS NULL",
            )
            .bind(session_id)
            .bind(now)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            tx.commit().await.map_err(map_sqlx_error)
        })
    }

    fn revoke_user_sessions(
        &self,
        user_id: Uuid,
        except_session_id: Option<Uuid>,
        reason: &'static str,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            sqlx::query(
                "UPDATE sessions SET revoked_at = $3, revoke_reason = $4 \
                 WHERE user_id = $1 AND revoked_at IS NULL \
                   AND ($2::uuid IS NULL OR id <> $2)",
            )
            .bind(user_id)
            .bind(except_session_id)
            .bind(now)
            .bind(reason)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            sqlx::query(
                "UPDATE refresh_tokens SET revoked_at = $3 \
                 WHERE user_id = $1 AND revoked_at IS NULL \
                   AND ($2::uuid IS NULL OR session_id IS DISTINCT FROM $2)",
            )
            .bind(user_id)
            .bind(except_session_id)
            .bind(now)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            tx.commit().await.map_err(map_sqlx_error)
        })
    }

    fn session_id_for_access_token(&self, access_token: &str) -> PortFuture<'_, Option<Uuid>> {
        let pool = self.pool.clone();
        let token_hash = hash_token(access_token);
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT id FROM sessions \
                 WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()",
            )
            .bind(token_hash)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            row.map(|r| r.try_get("id").map_err(map_sqlx_error))
                .transpose()
        })
    }

    fn session_id_for_refresh_token(&self, refresh_token: &str) -> PortFuture<'_, Option<Uuid>> {
        let pool = self.pool.clone();
        let token_hash = hash_token(refresh_token);
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT session_id FROM refresh_tokens \
                 WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()",
            )
            .bind(token_hash)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            row.map(|r| r.try_get("session_id").map_err(map_sqlx_error))
                .transpose()
                .map(|opt| opt.flatten())
        })
    }

    fn user_id_for_session(&self, session_id: Uuid) -> PortFuture<'_, Option<Uuid>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT user_id FROM sessions \
                 WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()",
            )
            .bind(session_id)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            row.map(|r| r.try_get("user_id").map_err(map_sqlx_error))
                .transpose()
        })
    }
}
