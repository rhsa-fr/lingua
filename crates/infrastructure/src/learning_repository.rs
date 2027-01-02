//! `LearningRepository` over PostgreSQL: catalog reads, enrollment, attempts.
//!
//! Every query lists its columns explicitly. In particular, no read path ever
//! returns `exercise_options.is_correct` to the HTTP layer except through the
//! grading-key fields, and those are never serialized to a client.

use std::collections::BTreeMap;

use chrono::{DateTime, Utc};
use lingua_application::AppError;
use lingua_application::ports::{
    BlockRow, CourseRow, EnrollmentRow, ExerciseOptionRow, ExerciseRow, LanguageRow,
    LearningRepository, LessonContentRow, LessonRow, PairItemRow, PortFuture, SubmissionWrite,
    TokenItemRow, UnitRow, UserStatsRow, VocabularyItemRow,
};
use lingua_domain::gamification::Streak;
use sqlx::Row as _;
use sqlx::postgres::{PgPool, PgRow};
use uuid::Uuid;

use crate::database::map_sqlx_error;

pub struct PgLearningRepository {
    pool: PgPool,
}

impl PgLearningRepository {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

const COURSE_SELECT: &str = "SELECT c.id, c.language_id, c.slug, c.title, c.subtitle, \
     c.description, c.estimated_minutes, \
     (SELECT count(*)::int FROM lessons l JOIN units u ON u.id = l.unit_id \
      WHERE u.course_id = c.id AND u.deleted_at IS NULL \
        AND l.status = 'published' AND l.deleted_at IS NULL) AS lesson_count \
     FROM courses c WHERE c.status = 'published' AND c.deleted_at IS NULL";

const ENROLLMENT_SELECT: &str = "SELECT e.id, e.course_id, c.title AS course_title, \
     c.slug AS course_slug, lang.code AS language_code, e.status, e.completed_lessons, \
     e.total_lessons, e.progress_basis_points, e.last_activity_at \
     FROM course_enrollments e \
     JOIN courses c ON c.id = e.course_id \
     JOIN languages lang ON lang.id = c.language_id";

fn course_from_row(row: &PgRow) -> Result<CourseRow, AppError> {
    Ok(CourseRow {
        id: row.try_get("id").map_err(map_sqlx_error)?,
        language_id: row.try_get("language_id").map_err(map_sqlx_error)?,
        slug: row.try_get("slug").map_err(map_sqlx_error)?,
        title: row.try_get("title").map_err(map_sqlx_error)?,
        subtitle: row.try_get("subtitle").map_err(map_sqlx_error)?,
        description: row.try_get("description").map_err(map_sqlx_error)?,
        estimated_minutes: row
            .try_get::<Option<i32>, _>("estimated_minutes")
            .map_err(map_sqlx_error)?
            .and_then(|v| u32::try_from(v).ok()),
        lesson_count: row
            .try_get::<i32, _>("lesson_count")
            .map_err(map_sqlx_error)?
            .max(0)
            .unsigned_abs(),
    })
}

fn enrollment_from_row(row: &PgRow) -> Result<EnrollmentRow, AppError> {
    Ok(EnrollmentRow {
        id: row.try_get("id").map_err(map_sqlx_error)?,
        course_id: row.try_get("course_id").map_err(map_sqlx_error)?,
        course_title: row.try_get("course_title").map_err(map_sqlx_error)?,
        course_slug: row.try_get("course_slug").map_err(map_sqlx_error)?,
        language_code: row.try_get("language_code").map_err(map_sqlx_error)?,
        status: row.try_get("status").map_err(map_sqlx_error)?,
        completed_lessons: row
            .try_get::<i32, _>("completed_lessons")
            .map_err(map_sqlx_error)?
            .max(0)
            .unsigned_abs(),
        total_lessons: row
            .try_get::<i32, _>("total_lessons")
            .map_err(map_sqlx_error)?
            .max(0)
            .unsigned_abs(),
        progress_basis_points: row
            .try_get::<i32, _>("progress_basis_points")
            .map_err(map_sqlx_error)?
            .max(0)
            .unsigned_abs()
            .min(10_000),
        last_activity_at: row.try_get("last_activity_at").map_err(map_sqlx_error)?,
    })
}

fn accepted_texts(config: &serde_json::Value) -> Vec<String> {
    config
        .get("accepted_texts")
        .and_then(serde_json::Value::as_array)
        .map(|values| {
            values
                .iter()
                .filter_map(|value| value.as_str().map(str::to_owned))
                .collect()
        })
        .unwrap_or_default()
}

fn string_list(value: Option<&serde_json::Value>) -> Vec<String> {
    value
        .and_then(serde_json::Value::as_array)
        .map(|values| {
            values
                .iter()
                .filter_map(|value| value.as_str().map(str::to_owned))
                .collect()
        })
        .unwrap_or_default()
}

fn item_list(value: Option<&serde_json::Value>) -> Vec<(String, String)> {
    value
        .and_then(serde_json::Value::as_array)
        .map(|values| {
            values
                .iter()
                .filter_map(|item| {
                    let id = item.get("id")?.as_str()?.to_owned();
                    let label = item.get("label")?.as_str()?.to_owned();
                    Some((id, label))
                })
                .collect()
        })
        .unwrap_or_default()
}

fn token_items(config: &serde_json::Value) -> Vec<TokenItemRow> {
    item_list(config.get("tokens"))
        .into_iter()
        .map(|(id, label)| TokenItemRow { id, label })
        .collect()
}

fn pair_items(config: &serde_json::Value, key: &str) -> Vec<PairItemRow> {
    item_list(config.get(key))
        .into_iter()
        .map(|(id, label)| PairItemRow { id, label })
        .collect()
}

fn correct_pairs(config: &serde_json::Value) -> Vec<(String, String)> {
    config
        .get("pairs")
        .and_then(serde_json::Value::as_array)
        .map(|pairs| {
            pairs
                .iter()
                .filter_map(|pair| {
                    let parts = pair.as_array()?;
                    if parts.len() != 2 {
                        return None;
                    }
                    Some((parts[0].as_str()?.to_owned(), parts[1].as_str()?.to_owned()))
                })
                .collect()
        })
        .unwrap_or_default()
}

fn block_entry_ids(payload: &serde_json::Value) -> Vec<Uuid> {
    payload
        .get("entry_ids")
        .and_then(serde_json::Value::as_array)
        .map(|ids| {
            ids.iter()
                .filter_map(|raw| raw.as_str().and_then(|value| Uuid::parse_str(value).ok()))
                .collect()
        })
        .unwrap_or_default()
}

fn vocabulary_item_from_row(row: &PgRow) -> Result<VocabularyItemRow, AppError> {
    Ok(VocabularyItemRow {
        id: row.try_get("id").map_err(map_sqlx_error)?,
        term: row.try_get("term").map_err(map_sqlx_error)?,
        reading: row.try_get("reading").map_err(map_sqlx_error)?,
        romanization: row.try_get("romanization").map_err(map_sqlx_error)?,
        part_of_speech: row.try_get("part_of_speech").map_err(map_sqlx_error)?,
        definition: row.try_get("definition").map_err(map_sqlx_error)?,
        definition_locale: row.try_get("definition_locale").map_err(map_sqlx_error)?,
        example_sentence: row.try_get("example_sentence").map_err(map_sqlx_error)?,
        example_translation: row.try_get("example_translation").map_err(map_sqlx_error)?,
        illustration_key: row.try_get("illustration_key").map_err(map_sqlx_error)?,
    })
}

impl LearningRepository for PgLearningRepository {
    fn list_languages(&self) -> PortFuture<'_, Vec<LanguageRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let rows = sqlx::query(
                "SELECT id, code, name_en, name_native, text_direction, sort_order \
                 FROM languages WHERE is_active ORDER BY sort_order, code",
            )
            .fetch_all(&pool)
            .await
            .map_err(map_sqlx_error)?;
            rows.iter()
                .map(|row| {
                    Ok(LanguageRow {
                        id: row.try_get("id").map_err(map_sqlx_error)?,
                        code: row.try_get("code").map_err(map_sqlx_error)?,
                        name_en: row.try_get("name_en").map_err(map_sqlx_error)?,
                        name_native: row.try_get("name_native").map_err(map_sqlx_error)?,
                        text_direction: row.try_get("text_direction").map_err(map_sqlx_error)?,
                        sort_order: u16::try_from(
                            row.try_get::<i16, _>("sort_order")
                                .map_err(map_sqlx_error)?
                                .max(0),
                        )
                        .unwrap_or(0),
                    })
                })
                .collect()
        })
    }

    fn list_courses(&self, language_id: Option<Uuid>) -> PortFuture<'_, Vec<CourseRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!(
                "{COURSE_SELECT} AND ($1::uuid IS NULL OR c.language_id = $1) \
                 ORDER BY c.title, c.id"
            );
            let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(language_id)
                .fetch_all(&pool)
                .await
                .map_err(map_sqlx_error)?;
            rows.iter().map(course_from_row).collect()
        })
    }

    fn course(&self, course_id: Uuid) -> PortFuture<'_, Option<CourseRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!("{COURSE_SELECT} AND c.id = $1");
            let row = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(course_id)
                .fetch_optional(&pool)
                .await
                .map_err(map_sqlx_error)?;
            row.as_ref().map(course_from_row).transpose()
        })
    }

    fn course_outline(&self, course_id: Uuid) -> PortFuture<'_, Vec<(UnitRow, Vec<LessonRow>)>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let rows = sqlx::query(
                "SELECT u.id AS unit_id, u.slug AS unit_slug, u.title AS unit_title, \
                        l.id AS lesson_id, l.slug AS lesson_slug, l.title AS lesson_title, \
                        l.estimated_minutes \
                 FROM units u \
                 LEFT JOIN lessons l ON l.unit_id = u.id AND l.status = 'published' \
                      AND l.deleted_at IS NULL \
                 WHERE u.course_id = $1 AND u.deleted_at IS NULL \
                 ORDER BY u.sort_order, u.id, l.sort_order, l.id",
            )
            .bind(course_id)
            .fetch_all(&pool)
            .await
            .map_err(map_sqlx_error)?;

            let mut units: Vec<(UnitRow, Vec<LessonRow>)> = Vec::new();
            let mut current: Option<Uuid> = None;
            for row in &rows {
                let unit_id: Uuid = row.try_get("unit_id").map_err(map_sqlx_error)?;
                if current != Some(unit_id) {
                    units.push((
                        UnitRow {
                            id: unit_id,
                            slug: row.try_get("unit_slug").map_err(map_sqlx_error)?,
                            title: row.try_get("unit_title").map_err(map_sqlx_error)?,
                        },
                        Vec::new(),
                    ));
                    current = Some(unit_id);
                }
                let lesson_id: Option<Uuid> = row.try_get("lesson_id").map_err(map_sqlx_error)?;
                if let (Some(lesson_id), Some(bucket)) = (lesson_id, units.last_mut()) {
                    bucket.1.push(LessonRow {
                        id: lesson_id,
                        slug: row.try_get("lesson_slug").map_err(map_sqlx_error)?,
                        title: row.try_get("lesson_title").map_err(map_sqlx_error)?,
                        estimated_minutes: u16::try_from(
                            row.try_get::<i16, _>("estimated_minutes")
                                .map_err(map_sqlx_error)?
                                .max(0),
                        )
                        .unwrap_or(0),
                    });
                }
            }
            Ok(units)
        })
    }

    fn lesson_content(&self, lesson_id: Uuid) -> PortFuture<'_, Option<LessonContentRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let lesson = sqlx::query(
                "SELECT l.id, l.title AS lesson_title, l.estimated_minutes, \
                        l.current_version_id, u.course_id, v.title AS version_title, v.summary, \
                        lang.code AS language_code, lang.text_direction \
                 FROM lessons l \
                 JOIN lesson_versions v ON v.id = l.current_version_id AND v.lesson_id = l.id \
                 JOIN units u ON u.id = l.unit_id \
                 JOIN languages lang ON lang.id = l.language_id \
                 WHERE l.id = $1 AND l.status = 'published' AND l.deleted_at IS NULL",
            )
            .bind(lesson_id)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let Some(lesson) = lesson else {
                return Ok(None);
            };
            let version_id: Uuid = lesson
                .try_get("current_version_id")
                .map_err(map_sqlx_error)?;

            let block_rows = sqlx::query(
                "SELECT block_type, payload FROM lesson_blocks \
                 WHERE lesson_version_id = $1 ORDER BY sort_order",
            )
            .bind(version_id)
            .fetch_all(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let mut blocks = Vec::with_capacity(block_rows.len());
            let mut per_block_entry_ids: Vec<Vec<Uuid>> = Vec::with_capacity(block_rows.len());
            let mut vocabulary_entry_ids: Vec<Uuid> = Vec::new();
            for row in &block_rows {
                let payload: serde_json::Value = row.try_get("payload").map_err(map_sqlx_error)?;
                let entry_ids = block_entry_ids(&payload);
                for id in &entry_ids {
                    if !vocabulary_entry_ids.contains(id) {
                        vocabulary_entry_ids.push(*id);
                    }
                }
                blocks.push(BlockRow {
                    block_type: row.try_get("block_type").map_err(map_sqlx_error)?,
                    text: payload
                        .get("text")
                        .and_then(serde_json::Value::as_str)
                        .map(str::to_owned),
                    illustration_key: payload
                        .get("illustration_key")
                        .and_then(serde_json::Value::as_str)
                        .map(str::to_owned),
                    vocabulary: Vec::new(),
                });
                per_block_entry_ids.push(entry_ids);
            }

            if !vocabulary_entry_ids.is_empty() {
                let vocabulary_rows = sqlx::query(
                    "SELECT id, term, reading, romanization, part_of_speech, definition, \
                            definition_locale, example_sentence, example_translation, \
                            illustration_key \
                     FROM vocabulary_entries \
                     WHERE id = ANY($1) AND deleted_at IS NULL",
                )
                .bind(&vocabulary_entry_ids)
                .fetch_all(&pool)
                .await
                .map_err(map_sqlx_error)?;
                let mut vocabulary: BTreeMap<Uuid, VocabularyItemRow> = BTreeMap::new();
                for row in &vocabulary_rows {
                    let item = vocabulary_item_from_row(row)?;
                    vocabulary.insert(item.id, item);
                }
                for (block, entry_ids) in blocks.iter_mut().zip(per_block_entry_ids.iter()) {
                    block.vocabulary = entry_ids
                        .iter()
                        .filter_map(|id| vocabulary.get(id).cloned())
                        .collect();
                }
            }

            let exercise_rows = sqlx::query(
                "SELECT e.id, e.exercise_type, e.prompt, e.points, e.config, \
                        o.id AS option_id, o.label, o.is_correct, o.sort_order AS option_order \
                 FROM exercises e \
                 LEFT JOIN exercise_options o ON o.exercise_id = e.id \
                 WHERE e.lesson_version_id = $1 \
                 ORDER BY e.sort_order, e.id, o.sort_order",
            )
            .bind(version_id)
            .fetch_all(&pool)
            .await
            .map_err(map_sqlx_error)?;

            let mut order: Vec<Uuid> = Vec::new();
            let mut grouped: BTreeMap<Uuid, ExerciseRow> = BTreeMap::new();
            for row in &exercise_rows {
                let exercise_id: Uuid = row.try_get("id").map_err(map_sqlx_error)?;
                if let std::collections::btree_map::Entry::Vacant(slot) = grouped.entry(exercise_id)
                {
                    let config: serde_json::Value =
                        row.try_get("config").map_err(map_sqlx_error)?;
                    slot.insert(ExerciseRow {
                        id: exercise_id,
                        exercise_type: row.try_get("exercise_type").map_err(map_sqlx_error)?,
                        prompt: row.try_get("prompt").map_err(map_sqlx_error)?,
                        points: u16::try_from(
                            row.try_get::<i16, _>("points")
                                .map_err(map_sqlx_error)?
                                .max(0),
                        )
                        .unwrap_or(0),
                        options: Vec::new(),
                        correct_option: None,
                        accepted_texts: accepted_texts(&config),
                        tokens: token_items(&config),
                        pairs_left: pair_items(&config, "left"),
                        pairs_right: pair_items(&config, "right"),
                        correct_tokens: string_list(config.get("correct_order")),
                        correct_pairs: correct_pairs(&config),
                    });
                    order.push(exercise_id);
                }
                let option_id: Option<Uuid> = row.try_get("option_id").map_err(map_sqlx_error)?;
                if let Some(option_id) = option_id {
                    let is_correct: bool = row.try_get("is_correct").map_err(map_sqlx_error)?;
                    if let Some(exercise) = grouped.get_mut(&exercise_id) {
                        if is_correct {
                            exercise.correct_option = Some(option_id);
                        }
                        exercise.options.push(ExerciseOptionRow {
                            id: option_id,
                            label: row.try_get("label").map_err(map_sqlx_error)?,
                            sort_order: row.try_get("option_order").map_err(map_sqlx_error)?,
                        });
                    }
                }
            }
            let exercises: Vec<ExerciseRow> = order
                .into_iter()
                .filter_map(|id| grouped.remove(&id))
                .collect();

            Ok(Some(LessonContentRow {
                lesson_id,
                course_id: lesson.try_get("course_id").map_err(map_sqlx_error)?,
                title: lesson.try_get("version_title").map_err(map_sqlx_error)?,
                summary: lesson.try_get("summary").map_err(map_sqlx_error)?,
                estimated_minutes: u16::try_from(
                    lesson
                        .try_get::<i16, _>("estimated_minutes")
                        .map_err(map_sqlx_error)?
                        .max(0),
                )
                .unwrap_or(0),
                language_code: lesson.try_get("language_code").map_err(map_sqlx_error)?,
                text_direction: lesson.try_get("text_direction").map_err(map_sqlx_error)?,
                version_id,
                blocks,
                exercises,
                vocabulary_entry_ids,
            }))
        })
    }

    fn enroll(
        &self,
        user_id: Uuid,
        course_id: Uuid,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, Option<EnrollmentRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;
            let course = sqlx::query(
                "SELECT language_id FROM courses \
                 WHERE id = $1 AND status = 'published' AND deleted_at IS NULL",
            )
            .bind(course_id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            let Some(course) = course else {
                return Ok(None);
            };
            let language_id: Uuid = course.try_get("language_id").map_err(map_sqlx_error)?;

            // Partial unique index keeps one active language row per learner.
            sqlx::query(
                "INSERT INTO user_learning_languages (id, user_id, language_id) \
                 VALUES ($1, $2, $3) \
                 ON CONFLICT (user_id, language_id) WHERE status = 'active' DO NOTHING",
            )
            .bind(Uuid::now_v7())
            .bind(user_id)
            .bind(language_id)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            let learning_language = sqlx::query(
                "SELECT id FROM user_learning_languages \
                 WHERE user_id = $1 AND language_id = $2 AND status = 'active' LIMIT 1",
            )
            .bind(user_id)
            .bind(language_id)
            .fetch_one(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;
            let learning_language_id: Uuid =
                learning_language.try_get("id").map_err(map_sqlx_error)?;

            let total_lessons: i32 = sqlx::query(
                "SELECT count(*)::int AS total FROM lessons l \
                 JOIN units u ON u.id = l.unit_id \
                 WHERE u.course_id = $1 AND u.deleted_at IS NULL \
                   AND l.status = 'published' AND l.deleted_at IS NULL",
            )
            .bind(course_id)
            .fetch_one(&mut *tx)
            .await
            .map_err(map_sqlx_error)?
            .try_get("total")
            .map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO course_enrollments \
                 (id, user_id, course_id, user_learning_language_id, enrolled_at, total_lessons) \
                 VALUES ($1, $2, $3, $4, $5, $6) \
                 ON CONFLICT (user_id, course_id) DO NOTHING",
            )
            .bind(Uuid::now_v7())
            .bind(user_id)
            .bind(course_id)
            .bind(learning_language_id)
            .bind(now)
            .bind(total_lessons)
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            let sql = format!("{ENROLLMENT_SELECT} WHERE e.user_id = $1 AND e.course_id = $2");
            let row = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(user_id)
                .bind(course_id)
                .fetch_optional(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            tx.commit().await.map_err(map_sqlx_error)?;
            row.as_ref().map(enrollment_from_row).transpose()
        })
    }

    fn enrollments(&self, user_id: Uuid) -> PortFuture<'_, Vec<EnrollmentRow>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let sql = format!(
                "{ENROLLMENT_SELECT} WHERE e.user_id = $1 \
                 ORDER BY e.last_activity_at DESC NULLS LAST, e.enrolled_at DESC"
            );
            let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
                .bind(user_id)
                .fetch_all(&pool)
                .await
                .map_err(map_sqlx_error)?;
            rows.iter().map(enrollment_from_row).collect()
        })
    }

    fn completed_lesson_ids(&self, user_id: Uuid, course_id: Uuid) -> PortFuture<'_, Vec<Uuid>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let rows = sqlx::query(
                "SELECT DISTINCT lc.lesson_id \
                 FROM lesson_completions lc \
                 JOIN lessons l ON l.id = lc.lesson_id \
                 JOIN units u ON u.id = l.unit_id \
                 WHERE lc.user_id = $1 AND u.course_id = $2",
            )
            .bind(user_id)
            .bind(course_id)
            .fetch_all(&pool)
            .await
            .map_err(map_sqlx_error)?;
            rows.iter()
                .map(|row| row.try_get("lesson_id").map_err(map_sqlx_error))
                .collect()
        })
    }

    fn has_completed_lesson(&self, user_id: Uuid, lesson_id: Uuid) -> PortFuture<'_, bool> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let row = sqlx::query(
                "SELECT EXISTS (SELECT 1 FROM lesson_completions \
                 WHERE user_id = $1 AND lesson_id = $2) AS done",
            )
            .bind(user_id)
            .bind(lesson_id)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            row.try_get("done").map_err(map_sqlx_error)
        })
    }

    fn user_stats(&self, user_id: Uuid, day_start: DateTime<Utc>) -> PortFuture<'_, UserStatsRow> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let totals =
                sqlx::query("SELECT total_xp, level FROM user_xp_totals WHERE user_id = $1")
                    .bind(user_id)
                    .fetch_optional(&pool)
                    .await
                    .map_err(map_sqlx_error)?;
            let total_xp: i64 = match &totals {
                Some(row) => row.try_get("total_xp").map_err(map_sqlx_error)?,
                None => 0,
            };
            let level: u32 = match &totals {
                Some(row) => u32::try_from(
                    row.try_get::<i32, _>("level")
                        .map_err(map_sqlx_error)?
                        .max(1),
                )
                .unwrap_or(1),
                None => 1,
            };
            let today = sqlx::query(
                "SELECT COALESCE(sum(amount), 0)::bigint AS xp_today \
                 FROM xp_transactions WHERE user_id = $1 AND created_at >= $2",
            )
            .bind(user_id)
            .bind(day_start)
            .fetch_one(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let xp_today: i64 = today.try_get("xp_today").map_err(map_sqlx_error)?;

            let streak_row = sqlx::query(
                "SELECT current_streak_days, longest_streak_days, last_activity_date, \
                        streak_started_on, grace_days_used \
                 FROM user_streaks WHERE user_id = $1",
            )
            .bind(user_id)
            .fetch_optional(&pool)
            .await
            .map_err(map_sqlx_error)?;
            let streak = match streak_row {
                Some(row) => Streak {
                    current_days: u32::try_from(
                        row.try_get::<i32, _>("current_streak_days")
                            .map_err(map_sqlx_error)?
                            .max(0),
                    )
                    .unwrap_or(0),
                    longest_days: u32::try_from(
                        row.try_get::<i32, _>("longest_streak_days")
                            .map_err(map_sqlx_error)?
                            .max(0),
                    )
                    .unwrap_or(0),
                    last_activity_date: row
                        .try_get("last_activity_date")
                        .map_err(map_sqlx_error)?,
                    streak_started_on: row.try_get("streak_started_on").map_err(map_sqlx_error)?,
                    grace_days_used: u8::try_from(
                        row.try_get::<i16, _>("grace_days_used")
                            .map_err(map_sqlx_error)?
                            .max(0),
                    )
                    .unwrap_or(0),
                },
                None => Streak::new(),
            };

            Ok(UserStatsRow {
                total_xp,
                level,
                xp_today,
                streak,
            })
        })
    }

    fn save_submission(&self, submission: SubmissionWrite) -> PortFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let mut tx = pool.begin().await.map_err(map_sqlx_error)?;

            sqlx::query(
                "INSERT INTO lesson_attempts \
                 (id, user_id, lesson_id, lesson_version_id, enrollment_id, status, \
                  submitted_at, score_points, max_points, score_basis_points) \
                 VALUES ($1, $2, $3, $4, $5, 'submitted', now(), $6, $7, $8)",
            )
            .bind(submission.attempt_id)
            .bind(submission.user_id)
            .bind(submission.lesson_id)
            .bind(submission.lesson_version_id)
            .bind(submission.enrollment_id)
            .bind(i32::try_from(submission.points).unwrap_or(i32::MAX))
            .bind(i32::try_from(submission.max_points).unwrap_or(i32::MAX))
            .bind(i32::try_from(submission.score_basis_points).unwrap_or(10_000))
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            for answer in &submission.answers {
                sqlx::query(
                    "INSERT INTO exercise_attempts \
                     (id, lesson_attempt_id, user_id, exercise_id, answer, is_correct, \
                      awarded_points) \
                     VALUES ($1, $2, $3, $4, $5, $6, $7)",
                )
                .bind(Uuid::now_v7())
                .bind(submission.attempt_id)
                .bind(submission.user_id)
                .bind(answer.exercise_id)
                .bind(&answer.answer)
                .bind(answer.is_correct)
                .bind(i32::try_from(answer.awarded_points).unwrap_or(0))
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            }

            let mut first_completion = false;
            if let Some(completion) = &submission.completion {
                first_completion = completion.is_first_completion;
                sqlx::query(
                    "INSERT INTO lesson_completions \
                     (id, user_id, lesson_attempt_id, lesson_id, lesson_version_id, \
                      enrollment_id, is_first_completion) \
                     VALUES ($1, $2, $3, $4, $5, $6, $7)",
                )
                .bind(completion.id)
                .bind(submission.user_id)
                .bind(submission.attempt_id)
                .bind(submission.lesson_id)
                .bind(submission.lesson_version_id)
                .bind(submission.enrollment_id)
                .bind(completion.is_first_completion)
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            }

            if let Some(enrollment_id) = submission.enrollment_id {
                if first_completion {
                    sqlx::query(
                        "UPDATE course_enrollments SET \
                         completed_lessons = LEAST(completed_lessons + 1, total_lessons), \
                         progress_basis_points = CASE WHEN total_lessons = 0 THEN 0 \
                             ELSE (LEAST(completed_lessons + 1, total_lessons) * 10000) \
                                  / total_lessons END, \
                         status = CASE WHEN total_lessons > 0 \
                                        AND completed_lessons + 1 >= total_lessons \
                                       THEN 'completed' ELSE status END, \
                         completed_at = CASE WHEN total_lessons > 0 \
                                              AND completed_lessons + 1 >= total_lessons \
                                             THEN now() ELSE completed_at END, \
                         last_activity_at = now() \
                         WHERE id = $1",
                    )
                    .bind(enrollment_id)
                    .execute(&mut *tx)
                    .await
                    .map_err(map_sqlx_error)?;
                } else {
                    sqlx::query(
                        "UPDATE course_enrollments SET last_activity_at = now() WHERE id = $1",
                    )
                    .bind(enrollment_id)
                    .execute(&mut *tx)
                    .await
                    .map_err(map_sqlx_error)?;
                }
            }

            // Ledger first, then the aggregate: an idempotency conflict inserts
            // nothing, so totals only move by the amounts that actually landed.
            let mut inserted_total: i64 = 0;
            for entry in &submission.xp {
                let inserted = sqlx::query(
                    "INSERT INTO xp_transactions \
                     (id, user_id, amount, reason, source_type, source_id, idempotency_key) \
                     VALUES ($1, $2, $3, $4, $5, $6, $7) \
                     ON CONFLICT (idempotency_key) DO NOTHING \
                     RETURNING amount",
                )
                .bind(entry.id)
                .bind(submission.user_id)
                .bind(i32::try_from(entry.amount).unwrap_or(i32::MAX))
                .bind(entry.reason)
                .bind(entry.source_type)
                .bind(entry.source_id)
                .bind(&entry.idempotency_key)
                .fetch_optional(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
                if let Some(row) = inserted {
                    inserted_total = inserted_total.saturating_add(
                        row.try_get::<i32, _>("amount").map_err(map_sqlx_error)? as i64,
                    );
                }
            }

            if inserted_total > 0 {
                let step = submission.level_xp_step.max(1);
                sqlx::query(
                    "INSERT INTO user_xp_totals \
                     (user_id, total_xp, lifetime_earned, level, last_transaction_at) \
                     VALUES ($1, $2, GREATEST($2, 0), GREATEST(1, $2 / $3 + 1), now()) \
                     ON CONFLICT (user_id) DO UPDATE SET \
                       total_xp = user_xp_totals.total_xp + EXCLUDED.total_xp, \
                       lifetime_earned = user_xp_totals.lifetime_earned \
                                         + GREATEST(EXCLUDED.total_xp, 0), \
                       level = GREATEST(1, \
                           (user_xp_totals.total_xp + EXCLUDED.total_xp) / $3 + 1), \
                       last_transaction_at = now()",
                )
                .bind(submission.user_id)
                .bind(inserted_total)
                .bind(step)
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            }

            let streak = &submission.streak;
            sqlx::query(
                "INSERT INTO user_streaks \
                 (user_id, current_streak_days, longest_streak_days, last_activity_date, \
                  streak_started_on, grace_days_used) \
                 VALUES ($1, $2, $3, $4, $5, $6) \
                 ON CONFLICT (user_id) DO UPDATE SET \
                   current_streak_days = EXCLUDED.current_streak_days, \
                   longest_streak_days = EXCLUDED.longest_streak_days, \
                   last_activity_date = EXCLUDED.last_activity_date, \
                   streak_started_on = EXCLUDED.streak_started_on, \
                   grace_days_used = EXCLUDED.grace_days_used",
            )
            .bind(submission.user_id)
            .bind(i32::try_from(streak.current_days).unwrap_or(i32::MAX))
            .bind(i32::try_from(streak.longest_days).unwrap_or(i32::MAX))
            .bind(streak.last_activity_date)
            .bind(streak.streak_started_on)
            .bind(i16::from(streak.grace_days_used))
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            let lessons_completed = i32::from(first_completion);
            sqlx::query(
                "INSERT INTO user_activity_logs \
                 (id, user_id, activity_date, lessons_completed, exercises_answered, xp_earned) \
                 VALUES ($1, $2, $3, $4, $5, $6) \
                 ON CONFLICT (user_id, activity_date) DO UPDATE SET \
                   lessons_completed = user_activity_logs.lessons_completed \
                                       + EXCLUDED.lessons_completed, \
                   exercises_answered = user_activity_logs.exercises_answered \
                                        + EXCLUDED.exercises_answered, \
                   xp_earned = user_activity_logs.xp_earned + EXCLUDED.xp_earned",
            )
            .bind(Uuid::now_v7())
            .bind(submission.user_id)
            .bind(submission.activity_date)
            .bind(lessons_completed)
            .bind(i32::try_from(submission.exercises_answered).unwrap_or(0))
            .bind(i32::try_from(submission.activity_xp).unwrap_or(i32::MAX))
            .execute(&mut *tx)
            .await
            .map_err(map_sqlx_error)?;

            // Completing a lesson seeds SM-2 cards for its vocabulary list.
            // Idempotent: repeated completions refresh last_seen_at only.
            for entry_id in &submission.vocabulary_entry_ids {
                sqlx::query(
                    "WITH entry AS ( \
                       SELECT id, language_id FROM vocabulary_entries \
                       WHERE id = $1 AND deleted_at IS NULL \
                     ), uv AS ( \
                       INSERT INTO user_vocabulary \
                         (id, user_id, vocabulary_entry_id, language_id, source, \
                          first_seen_at, last_seen_at) \
                       SELECT $2, $3, entry.id, entry.language_id, 'lesson', now(), now() \
                       FROM entry \
                       ON CONFLICT (user_id, vocabulary_entry_id) WHERE deleted_at IS NULL \
                       DO UPDATE SET last_seen_at = now() \
                       RETURNING id \
                     ), card AS ( \
                       INSERT INTO review_cards (id, user_vocabulary_id, user_id, due_at) \
                       SELECT $4, uv.id, $3, now() FROM uv \
                       ON CONFLICT (user_vocabulary_id) DO NOTHING \
                       RETURNING id, due_at \
                     ) \
                     INSERT INTO review_schedules \
                       (id, review_card_id, user_id, due_date, due_at) \
                     SELECT $5, card.id, $3, (card.due_at AT TIME ZONE 'UTC')::date, card.due_at \
                     FROM card \
                     ON CONFLICT (review_card_id, due_date) DO NOTHING",
                )
                .bind(entry_id)
                .bind(Uuid::now_v7())
                .bind(submission.user_id)
                .bind(Uuid::now_v7())
                .bind(Uuid::now_v7())
                .execute(&mut *tx)
                .await
                .map_err(map_sqlx_error)?;
            }

            tx.commit().await.map_err(map_sqlx_error)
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
