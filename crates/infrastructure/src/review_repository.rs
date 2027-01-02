//! `ReviewRepository` over PostgreSQL: due queue, SM-2 card state,
//! append-only review history and materialized review schedules.

use chrono::{DateTime, NaiveDate, Utc};
use lingua_application::AppError;
use lingua_application::ports::{
    DueCardRow, PortFuture, ReviewCardStateRow, ReviewGradeWrite, ReviewRepository,
    ReviewSummaryRow,
};
use sqlx::Row as _;
use sqlx::postgres::{PgPool, PgRow};
use uuid::Uuid;

use crate::database::map_sqlx_error;

pub struct PgReviewRepository {
    pool: PgPool,
}

impl PgReviewRepository {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

const CARD_SELECT: &str = "SELECT rc.id AS card_id, ve.id AS vocabulary_entry_id, \
     ve.term, ve.reading, ve.romanization, ve.part_of_speech, ve.definition, \
     ve.definition_locale, ve.example_sentence, ve.example_translation, \
     ve.illustration_key, \
     l.code AS language_code, l.name_native AS language_name, l.text_direction, \
     rc.ease_factor::float8 AS ease_factor, rc.interval_days, rc.repetitions, \
     rc.lapses, rc.due_at \
     FROM review_cards rc \
     JOIN user_vocabulary uv ON uv.id = rc.user_vocabulary_id \
     JOIN vocabulary_entries ve ON ve.id = uv.vocabulary_entry_id \
     JOIN languages l ON l.id = uv.language_id";

const DUE_FILTER: &str = "WHERE rc.user_id = $1 AND rc.suspended_at IS NULL \
     AND rc.due_at <= $2 AND ve.deleted_at IS NULL AND uv.deleted_at IS NULL";

fn due_card_from_row(row: &PgRow) -> Result<DueCardRow, AppError> {
    Ok(DueCardRow {
        card_id: row.try_get("card_id").map_err(map_sqlx_error)?,
        vocabulary_entry_id: row.try_get("vocabulary_entry_id").map_err(map_sqlx_error)?,
        term: row.try_get("term").map_err(map_sqlx_error)?,
        reading: row.try_get("reading").map_err(map_sqlx_error)?,
        romanization: row.try_get("romanization").map_err(map_sqlx_error)?,
        part_of_speech: row.try_get("part_of_speech").map_err(map_sqlx_error)?,
        definition: row.try_get("definition").map_err(map_sqlx_error)?,
        definition_locale: row.try_get("definition_locale").map_err(map_sqlx_error)?,
        example_sentence: row.try_get("example_sentence").map_err(map_sqlx_error)?,
        example_translation: row.try_get("example_translation").map_err(map_sqlx_error)?,
        language_code: row.try_get("language_code").map_err(map_sqlx_error)?,
        language_name: row.try_get("language_name").map_err(map_sqlx_error)?,
        text_direction: row.try_get("text_direction").map_err(map_sqlx_error)?,
        illustration_key: row.try_get("illustration_key").map_err(map_sqlx_error)?,
        ease_factor: row.try_get("ease_factor").map_err(map_sqlx_error)?,
        interval_days: u32::try_from(
            row.try_get::<i32, _>("interval_days")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(0),
        repetitions: u32::try_from(
            row.try_get::<i32, _>("repetitions")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(0),
        lapses: u32::try_from(
            row.try_get::<i32, _>("lapses")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(0),
        due_at: row.try_get("due_at").map_err(map_sqlx_error)?,
    })
}

impl ReviewRepository for PgReviewRepository {
    fn summary(
        &self,
        user_id: Uuid,
        now: DateTime<Utc>,
        day_start: DateTime<Utc>,
    ) -> PortFuture<'_, ReviewSummaryRow> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT \
                   (SELECT count(*) FROM review_cards \
                    WHERE user_id = $1 AND suspended_at IS NULL AND due_at <= $2)::int AS due_count, \
                   (SELECT count(*) FROM review_cards WHERE user_id = $1)::int AS total_cards, \
                   (SELECT count(*) FROM review_cards \
                    WHERE user_id = $1 AND suspended_at IS NOT NULL)::int AS suspended_cards, \
                   (SELECT count(*) FROM review_history \
                    WHERE user_id = $1 AND reviewed_at >= $3)::int AS reviewed_today, \
                   COALESCE((SELECT review_cards_per_day FROM user_preferences \
                             WHERE user_id = $1), 100)::int AS daily_limit",
            )
            .bind(user_id)
            .bind(now)
            .bind(day_start)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            Ok(ReviewSummaryRow {
                due_count: u32::try_from(
                    row.try_get::<i32, _>("due_count")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                total_cards: u32::try_from(
                    row.try_get::<i32, _>("total_cards")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                suspended_cards: u32::try_from(
                    row.try_get::<i32, _>("suspended_cards")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                reviewed_today: u32::try_from(
                    row.try_get::<i32, _>("reviewed_today")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                daily_limit: u32::try_from(
                    row.try_get::<i32, _>("daily_limit")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
            })
        })
    }

    fn due_cards(
        &self,
        user_id: Uuid,
        now: DateTime<Utc>,
        limit: i64,
        offset: i64,
    ) -> PortFuture<'_, Vec<DueCardRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!(
                "{CARD_SELECT} {DUE_FILTER} ORDER BY rc.due_at ASC, rc.id ASC LIMIT $3 OFFSET $4"
            );
            let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(user_id)
                .bind(now)
                .bind(limit)
                .bind(offset)
                .fetch_all(&pool)
                .await
                .map_err(map_sqlx_error)?;
            rows.iter().map(due_card_from_row).collect()
        })
    }

    fn suspended_cards(
        &self,
        user_id: Uuid,
        limit: i64,
        offset: i64,
    ) -> PortFuture<'_, Vec<DueCardRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!(
                "{CARD_SELECT} WHERE rc.user_id = $1 AND rc.suspended_at IS NOT NULL \
                 AND ve.deleted_at IS NULL AND uv.deleted_at IS NULL \
                 ORDER BY rc.suspended_at DESC, rc.id ASC LIMIT $2 OFFSET $3"
            );
            let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(user_id)
                .bind(limit)
                .bind(offset)
                .fetch_all(&pool)
                .await
                .map_err(map_sqlx_error)?;
            rows.iter().map(due_card_from_row).collect()
        })
    }

    fn due_count(&self, user_id: Uuid, now: DateTime<Utc>) -> PortFuture<'_, u32> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT count(*)::int AS due_count FROM review_cards \
                 WHERE user_id = $1 AND suspended_at IS NULL AND due_at <= $2",
            )
            .bind(user_id)
            .bind(now)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            Ok(u32::try_from(
                row.try_get::<i32, _>("due_count")
                    .map_err(map_sqlx_error)?
                    .max(0),
            )
            .unwrap_or(0))
        })
    }

    fn card_state(
        &self,
        card_id: Uuid,
        user_id: Uuid,
    ) -> PortFuture<'_, Option<ReviewCardStateRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT id, user_id, ease_factor::float8 AS ease_factor, interval_days, \
                        repetitions, lapses, due_at, last_reviewed_at, suspended_at \
                 FROM review_cards WHERE id = $1 AND user_id = $2",
            )
            .bind(card_id)
            .bind(user_id)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let Some(row) = row else {
                return Ok(None);
            };
            Ok(Some(ReviewCardStateRow {
                card_id: row.try_get("id").map_err(map_sqlx_error)?,
                user_id: row.try_get("user_id").map_err(map_sqlx_error)?,
                ease_factor: row.try_get("ease_factor").map_err(map_sqlx_error)?,
                interval_days: u32::try_from(
                    row.try_get::<i32, _>("interval_days")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                repetitions: u32::try_from(
                    row.try_get::<i32, _>("repetitions")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                lapses: u32::try_from(
                    row.try_get::<i32, _>("lapses")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                due_at: row.try_get("due_at").map_err(map_sqlx_error)?,
                last_reviewed_at: row.try_get("last_reviewed_at").map_err(map_sqlx_error)?,
                suspended_at: row.try_get("suspended_at").map_err(map_sqlx_error)?,
            }))
        })
    }

    fn save_grade(&self, write: ReviewGradeWrite) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;

            let updated = sqlx::query(
                "UPDATE review_cards SET \
                   ease_factor = $3, interval_days = $4, repetitions = $5, \
                   lapses = $6, due_at = $7, last_reviewed_at = $8 \
                 WHERE id = $1 AND user_id = $2 AND suspended_at IS NULL",
            )
            .bind(write.card_id)
            .bind(write.user_id)
            .bind(write.ease_after)
            .bind(i32::try_from(write.interval_after_days).unwrap_or(i32::MAX))
            .bind(i32::try_from(write.repetitions_after).unwrap_or(i32::MAX))
            .bind(i32::try_from(write.lapses_after).unwrap_or(i32::MAX))
            .bind(write.due_at)
            .bind(write.reviewed_at)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            if updated.rows_affected() == 0 {
                return Err(AppError::Domain(lingua_domain::DomainError::Conflict(
                    "review card is suspended or no longer exists".to_owned(),
                )));
            }

            let previous_schedule = sqlx::query(
                "UPDATE review_schedules SET status = 'completed', served_at = $2 \
                 WHERE review_card_id = $1 AND status = 'pending' \
                 RETURNING id",
            )
            .bind(write.card_id)
            .bind(write.reviewed_at)
            .fetch_optional(&mut *tx)
            .await
            .map_err(map_sqlx_error)?
            .map(|row| row.try_get::<Uuid, _>("id"))
            .transpose()
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO review_schedules \
                 (id, review_card_id, user_id, due_date, due_at) \
                 VALUES ($1, $2, $3, ($4 AT TIME ZONE 'UTC')::date, $4) \
                 ON CONFLICT (review_card_id, due_date) DO UPDATE SET \
                   due_at = EXCLUDED.due_at, status = 'pending', served_at = NULL",
            )
            .bind(Uuid::now_v7())
            .bind(write.card_id)
            .bind(write.user_id)
            .bind(write.due_at)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO review_history \
                 (id, review_card_id, user_id, review_schedule_id, grade, reviewed_at, \
                  response_ms, interval_before_days, interval_after_days, \
                  ease_before, ease_after) \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
            )
            .bind(Uuid::now_v7())
            .bind(write.card_id)
            .bind(write.user_id)
            .bind(previous_schedule)
            .bind(i16::from(write.grade))
            .bind(write.reviewed_at)
            .bind(
                write
                    .response_ms
                    .map(|value| value.min(i32::MAX as u32) as i32),
            )
            .bind(i32::try_from(write.interval_before_days).unwrap_or(i32::MAX))
            .bind(i32::try_from(write.interval_after_days).unwrap_or(i32::MAX))
            .bind(write.ease_before)
            .bind(write.ease_after)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            let activity_date: NaiveDate = write.activity_date;
            sqlx::query(
                "INSERT INTO user_activity_logs \
                 (id, user_id, activity_date, reviews_completed) \
                 VALUES ($1, $2, $3, 1) \
                 ON CONFLICT (user_id, activity_date) DO UPDATE SET \
                   reviews_completed = user_activity_logs.reviews_completed + 1",
            )
            .bind(Uuid::now_v7())
            .bind(write.user_id)
            .bind(activity_date)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            tx.commit().await.map_err(map_sqlx_error)
        })
    }

    fn set_suspended(
        &self,
        card_id: Uuid,
        user_id: Uuid,
        suspended: bool,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, bool> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let result = sqlx::query(
                "UPDATE review_cards SET suspended_at = CASE WHEN $3 THEN $4 ELSE NULL END \
                 WHERE id = $1 AND user_id = $2",
            )
            .bind(card_id)
            .bind(user_id)
            .bind(suspended)
            .bind(now)
            .execute(&pool)
            .await
            .map_err(map_sqlx_error)?;
            Ok(result.rows_affected() > 0)
        })
    }

    fn user_timezone(&self, user_id: Uuid) -> PortFuture<'_, String> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT COALESCE((SELECT timezone FROM user_preferences WHERE user_id = $1), \
                                 'Asia/Jakarta') AS timezone",
            )
            .bind(user_id)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            row.try_get("timezone").map_err(map_sqlx_error)
        })
    }
}
