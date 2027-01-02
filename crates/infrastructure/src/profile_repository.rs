//! `ProfileRepository` over PostgreSQL: `users` + `user_profiles` +
//! `user_preferences` joined into one account view.

use lingua_application::AppError;
use lingua_application::ports::{PortFuture, ProfileRepository, ProfileRow, ProfileUpdate};
use sqlx::Row as _;
use sqlx::postgres::{PgPool, PgRow};
use uuid::Uuid;

use crate::database::map_sqlx_error;

pub struct PgProfileRepository {
    pool: PgPool,
}

impl PgProfileRepository {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

const PROFILE_SELECT: &str = "SELECT u.id AS user_id, u.email, u.status, u.created_at, \
     COALESCE(p.display_name, split_part(u.email, '@', 1)) AS display_name, \
     p.bio, TRIM(p.country_code) AS country_code, p.birth_year, \
     COALESCE(pref.timezone, 'Asia/Jakarta') AS timezone, \
     COALESCE(pref.daily_goal_minutes, 15::smallint) AS daily_goal_minutes, \
     COALESCE(pref.new_cards_per_day, 20::smallint) AS new_cards_per_day, \
     COALESCE(pref.review_cards_per_day, 100::smallint) AS review_cards_per_day, \
     COALESCE(pref.ui_locale, 'id') AS ui_locale, \
     COALESCE(pref.theme, 'system') AS theme, \
     COALESCE(pref.reduced_motion, false) AS reduced_motion, \
     COALESCE(pref.audio_autoplay, true) AS audio_autoplay, \
     COALESCE(pref.show_romanization, true) AS show_romanization \
     FROM users u \
     LEFT JOIN user_profiles p ON p.user_id = u.id \
     LEFT JOIN user_preferences pref ON pref.user_id = u.id \
     WHERE u.id = $1 AND u.deleted_at IS NULL";

fn row_to_profile(row: &PgRow) -> Result<ProfileRow, AppError> {
    Ok(ProfileRow {
        user_id: row.try_get("user_id").map_err(map_sqlx_error)?,
        email: row.try_get("email").map_err(map_sqlx_error)?,
        status: row.try_get("status").map_err(map_sqlx_error)?,
        display_name: row.try_get("display_name").map_err(map_sqlx_error)?,
        bio: row.try_get("bio").map_err(map_sqlx_error)?,
        country_code: row.try_get("country_code").map_err(map_sqlx_error)?,
        birth_year: row
            .try_get::<Option<i16>, _>("birth_year")
            .map_err(map_sqlx_error)?
            .map(i32::from),
        timezone: row.try_get("timezone").map_err(map_sqlx_error)?,
        daily_goal_minutes: u16::try_from(
            row.try_get::<i16, _>("daily_goal_minutes")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(15),
        new_cards_per_day: u16::try_from(
            row.try_get::<i16, _>("new_cards_per_day")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(20),
        review_cards_per_day: u16::try_from(
            row.try_get::<i16, _>("review_cards_per_day")
                .map_err(map_sqlx_error)?
                .max(0),
        )
        .unwrap_or(100),
        ui_locale: row.try_get("ui_locale").map_err(map_sqlx_error)?,
        theme: row.try_get("theme").map_err(map_sqlx_error)?,
        reduced_motion: row.try_get("reduced_motion").map_err(map_sqlx_error)?,
        audio_autoplay: row.try_get("audio_autoplay").map_err(map_sqlx_error)?,
        show_romanization: row.try_get("show_romanization").map_err(map_sqlx_error)?,
        created_at: row.try_get("created_at").map_err(map_sqlx_error)?,
    })
}

async fn fetch_profile(pool: &PgPool, user_id: Uuid) -> Result<Option<ProfileRow>, AppError> {
    let row = sqlx::query(PROFILE_SELECT)
        .bind(user_id)
        .fetch_optional(pool)
        .await
        .map_err(map_sqlx_error)?;
    row.as_ref().map(row_to_profile).transpose()
}

impl ProfileRepository for PgProfileRepository {
    fn get(&self, user_id: Uuid) -> PortFuture<'_, Option<ProfileRow>> {
        let pool = self.pool.clone();
        Box::pin(async move { fetch_profile(&pool, user_id).await })
    }

    fn update(&self, user_id: Uuid, update: ProfileUpdate) -> PortFuture<'_, Option<ProfileRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO user_profiles \
                 (user_id, display_name, bio, country_code, birth_year) \
                 VALUES ($1, $2, $3, $4::char(2), $5) \
                 ON CONFLICT (user_id) DO UPDATE SET \
                   display_name = EXCLUDED.display_name, \
                   bio = EXCLUDED.bio, \
                   country_code = EXCLUDED.country_code, \
                   birth_year = EXCLUDED.birth_year",
            )
            .bind(user_id)
            .bind(&update.display_name)
            .bind(update.bio.as_deref())
            .bind(update.country_code.as_deref())
            .bind(update.birth_year.map(|year| year as i16))
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO user_preferences \
                 (user_id, timezone, daily_goal_minutes, new_cards_per_day, \
                  review_cards_per_day, ui_locale, theme, reduced_motion, \
                  audio_autoplay, show_romanization) \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) \
                 ON CONFLICT (user_id) DO UPDATE SET \
                   timezone = EXCLUDED.timezone, \
                   daily_goal_minutes = EXCLUDED.daily_goal_minutes, \
                   new_cards_per_day = EXCLUDED.new_cards_per_day, \
                   review_cards_per_day = EXCLUDED.review_cards_per_day, \
                   ui_locale = EXCLUDED.ui_locale, \
                   theme = EXCLUDED.theme, \
                   reduced_motion = EXCLUDED.reduced_motion, \
                   audio_autoplay = EXCLUDED.audio_autoplay, \
                   show_romanization = EXCLUDED.show_romanization",
            )
            .bind(user_id)
            .bind(&update.timezone)
            .bind(i16::try_from(update.daily_goal_minutes).unwrap_or(15))
            .bind(i16::try_from(update.new_cards_per_day).unwrap_or(20))
            .bind(i16::try_from(update.review_cards_per_day).unwrap_or(100))
            .bind(&update.ui_locale)
            .bind(&update.theme)
            .bind(update.reduced_motion)
            .bind(update.audio_autoplay)
            .bind(update.show_romanization)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            tx.commit().await.map_err(map_sqlx_error)?;
            fetch_profile(&pool, user_id).await
        })
    }
}
