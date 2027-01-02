//! PostgreSQL-backed fixed-window rate limiter.
//!
//! The single upsert statement is atomic across processes, so multiple API
//! instances share the same counters until Redis/Valkey replaces this adapter.

use chrono::{DateTime, Duration, Utc};
use lingua_application::ports::{PortFuture, RateLimitOutcome, RateLimiter};
use sqlx::Row as _;
use sqlx::postgres::PgPool;

use crate::database::map_sqlx_error;

pub struct PgRateLimiter {
    pool: PgPool,
}

impl PgRateLimiter {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl RateLimiter for PgRateLimiter {
    fn consume(
        &self,
        key: &str,
        limit: u32,
        window_seconds: i64,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, RateLimitOutcome> {
        let pool = self.pool.clone();
        let key = key.to_owned();
        let window_interval = format!("{} seconds", window_seconds.max(1));
        let limit = i64::from(limit);
        Box::pin(async move {
            if limit <= 0 {
                return Ok(RateLimitOutcome {
                    allowed: true,
                    retry_after_seconds: 0,
                });
            }
            let row = sqlx::query(
                "INSERT INTO rate_limit_counters (bucket_key, window_started_at, request_count) \
                 VALUES ($1, $2, 1) \
                 ON CONFLICT (bucket_key) DO UPDATE SET \
                   request_count = CASE \
                     WHEN rate_limit_counters.window_started_at <= $2 - ($3::text)::interval \
                     THEN 1 ELSE rate_limit_counters.request_count + 1 END, \
                   window_started_at = CASE \
                     WHEN rate_limit_counters.window_started_at <= $2 - ($3::text)::interval \
                     THEN $2 ELSE rate_limit_counters.window_started_at END \
                 RETURNING request_count, window_started_at",
            )
            .bind(&key)
            .bind(now)
            .bind(&window_interval)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let count: i32 = row.try_get("request_count").map_err(map_sqlx_error)?;
            let window_started_at: DateTime<Utc> =
                row.try_get("window_started_at").map_err(map_sqlx_error)?;
            let window_end = window_started_at + Duration::seconds(window_seconds.max(1));
            let retry_after_seconds = (window_end - now).num_seconds().max(1);
            Ok(RateLimitOutcome {
                allowed: i64::from(count) <= limit,
                retry_after_seconds,
            })
        })
    }
}
