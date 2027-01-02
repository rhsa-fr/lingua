//! `/api/v1` catalog, lesson and progress endpoints.
//!
//! Handlers are thin: they authenticate, call one use case and map rows to
//! DTOs. Correctness flags never cross this boundary.

use axum::extract::{Path, Query, State};
use axum::http::HeaderMap;
use axum::routing::{get, post};
use axum::{Json, Router};
use lingua_api_contracts::{
    AnswerInput, AttemptResultView, CourseDetailView, CourseView, EnrollmentView,
    ExerciseOptionView, ExerciseResultView, ExerciseView, LanguageView, LessonBlockView,
    LessonSummaryView, LessonView, MatchPairItemView, MyProgressView, OrderTokenView, Page,
    PageQuery, PairAnswer, StreakView, SubmitAttemptRequest, UnitView, VocabularyItemView,
};
use lingua_application::learning::LearningDeps;
use lingua_application::ports::AnswerSubmission;
use lingua_application::ports::{EnrollmentRow, ExerciseRow, LessonContentRow};
use serde::Deserialize;
use uuid::Uuid;

use crate::error::ApiError;
use crate::routes::auth;
use crate::state::AppState;

fn learning(state: &AppState) -> Result<&LearningDeps, ApiError> {
    state
        .learning()
        .ok_or_else(|| ApiError::App(lingua_application::AppError::Unavailable("database")))
}

fn catalog(deps: &LearningDeps) -> lingua_application::catalog::CatalogDeps {
    lingua_application::catalog::CatalogDeps {
        repo: deps.repo.clone(),
    }
}

/// Bearer token to user id, or `None` for anonymous visitors. An invalid token
/// is treated as anonymous on read-only catalog pages rather than a 401, so a
/// stale session still shows the public catalog.
async fn optional_user(state: &AppState, headers: &HeaderMap) -> Option<Uuid> {
    auth::current_user(state, headers)
        .await
        .ok()
        .map(|user| user.id())
}

fn page_of<T>(items: Vec<T>, query: &PageQuery) -> Result<Page<T>, ApiError> {
    let (limit, offset) = query
        .limit_offset()
        .map_err(|detail| ApiError::BadRequest {
            detail: detail.to_owned(),
        })?;
    let total = items.len() as u64;
    let items = items
        .into_iter()
        .skip(usize::try_from(offset).unwrap_or(usize::MAX))
        .take(usize::try_from(limit).unwrap_or(usize::MAX))
        .collect();
    Ok(Page {
        items,
        page: query.page,
        page_size: query.page_size,
        total,
    })
}

fn language_view(row: lingua_application::ports::LanguageRow) -> LanguageView {
    LanguageView {
        id: row.id,
        code: row.code,
        name_en: row.name_en,
        name_native: row.name_native,
        text_direction: row.text_direction,
        sort_order: row.sort_order,
    }
}

fn course_view(
    row: lingua_application::ports::CourseRow,
    enrollment: Option<&EnrollmentRow>,
) -> CourseView {
    CourseView {
        id: row.id,
        language_id: row.language_id,
        slug: row.slug,
        title: row.title,
        subtitle: row.subtitle,
        description: row.description,
        estimated_minutes: row.estimated_minutes,
        lesson_count: row.lesson_count,
        enrolled: enrollment.is_some(),
        completed_lessons: enrollment.map_or(0, |e| e.completed_lessons),
        progress_basis_points: enrollment.map_or(0, |e| e.progress_basis_points),
    }
}

fn enrollment_view(row: EnrollmentRow) -> EnrollmentView {
    EnrollmentView {
        id: row.id,
        course_id: row.course_id,
        course_title: row.course_title,
        course_slug: row.course_slug,
        language_code: row.language_code,
        status: row.status,
        completed_lessons: row.completed_lessons,
        total_lessons: row.total_lessons,
        progress_basis_points: row.progress_basis_points,
        last_activity_at: row.last_activity_at,
    }
}

fn exercise_view(row: &ExerciseRow) -> ExerciseView {
    ExerciseView {
        id: row.id,
        exercise_type: row.exercise_type.clone(),
        prompt: row.prompt.clone(),
        points: row.points,
        options: row
            .options
            .iter()
            .map(|option| ExerciseOptionView {
                id: option.id,
                label: option.label.clone(),
                sort_order: option.sort_order,
            })
            .collect(),
        tokens: row
            .tokens
            .iter()
            .map(|token| OrderTokenView {
                id: token.id.clone(),
                label: token.label.clone(),
            })
            .collect(),
        pairs_left: row
            .pairs_left
            .iter()
            .map(|pair| MatchPairItemView {
                id: pair.id.clone(),
                label: pair.label.clone(),
            })
            .collect(),
        pairs_right: row
            .pairs_right
            .iter()
            .map(|pair| MatchPairItemView {
                id: pair.id.clone(),
                label: pair.label.clone(),
            })
            .collect(),
    }
}

fn vocabulary_item_view(item: lingua_application::ports::VocabularyItemRow) -> VocabularyItemView {
    VocabularyItemView {
        id: item.id,
        term: item.term,
        reading: item.reading,
        romanization: item.romanization,
        part_of_speech: item.part_of_speech,
        definition: item.definition,
        definition_locale: item.definition_locale,
        example_sentence: item.example_sentence,
        example_translation: item.example_translation,
        illustration_key: item.illustration_key,
    }
}

fn lesson_view(content: LessonContentRow) -> LessonView {
    LessonView {
        id: content.lesson_id,
        course_id: content.course_id,
        title: content.title,
        summary: content.summary,
        estimated_minutes: content.estimated_minutes,
        language_code: content.language_code,
        text_direction: content.text_direction,
        blocks: content
            .blocks
            .into_iter()
            .map(|block| LessonBlockView {
                block_type: block.block_type,
                text: block.text,
                illustration_key: block.illustration_key,
                vocabulary: block
                    .vocabulary
                    .into_iter()
                    .map(vocabulary_item_view)
                    .collect(),
            })
            .collect(),
        exercises: content.exercises.iter().map(exercise_view).collect(),
    }
}

#[derive(Debug, Deserialize)]
pub(crate) struct CourseQuery {
    #[serde(flatten)]
    page: PageQuery,
    language_id: Option<Uuid>,
}

#[utoipa::path(get, path = "/api/v1/languages", tag = "learning",
    params(("page" = Option<u32>, Query, description = "Page number"), ("page_size" = Option<u32>, Query, description = "Items per page, max 100")),
    responses((status = 200, description = "Active languages", body = Page<LanguageView>)))]
pub(crate) async fn languages(
    State(state): State<AppState>,
    Query(query): Query<PageQuery>,
) -> Result<Json<Page<LanguageView>>, ApiError> {
    let deps = learning(&state)?;
    let rows = lingua_application::catalog::languages(&catalog(deps)).await?;
    Ok(Json(page_of(
        rows.into_iter().map(language_view).collect(),
        &query,
    )?))
}

#[utoipa::path(get, path = "/api/v1/courses", tag = "learning",
    params(
        ("language_id" = Option<Uuid>, Query, description = "Filter by language"),
        ("page" = Option<u32>, Query),
        ("page_size" = Option<u32>, Query)
    ),
    responses((status = 200, description = "Published courses", body = Page<CourseView>)))]
pub(crate) async fn courses(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<CourseQuery>,
) -> Result<Json<Page<CourseView>>, ApiError> {
    let deps = learning(&state)?;
    let user_id = optional_user(&state, &headers).await;
    let enrollments = match user_id {
        Some(user_id) => deps.repo.enrollments(user_id).await?,
        None => Vec::new(),
    };
    let rows = lingua_application::catalog::courses(&catalog(deps), query.language_id).await?;
    let views = rows
        .into_iter()
        .map(|row| {
            let enrollment = enrollments.iter().find(|e| e.course_id == row.id);
            course_view(row, enrollment)
        })
        .collect();
    Ok(Json(page_of(views, &query.page)?))
}

#[utoipa::path(get, path = "/api/v1/courses/{course_id}", tag = "learning",
    params(("course_id" = Uuid, Path, description = "Course id")),
    responses(
        (status = 200, description = "Course outline", body = CourseDetailView),
        (status = 404, description = "Course not found", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn course_detail(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(course_id): Path<Uuid>,
) -> Result<Json<CourseDetailView>, ApiError> {
    let deps = learning(&state)?;
    let user_id = optional_user(&state, &headers).await;
    let detail =
        lingua_application::catalog::course_detail(&catalog(deps), course_id, user_id).await?;
    let units = detail
        .units
        .into_iter()
        .map(|bucket| UnitView {
            id: bucket.unit.id,
            slug: bucket.unit.slug,
            title: bucket.unit.title,
            lessons: bucket
                .lessons
                .into_iter()
                .map(|lesson| LessonSummaryView {
                    id: lesson.id,
                    slug: lesson.slug,
                    title: lesson.title,
                    estimated_minutes: lesson.estimated_minutes,
                    completed: detail.completed_lesson_ids.contains(&lesson.id),
                })
                .collect(),
        })
        .collect();
    Ok(Json(CourseDetailView {
        course: course_view(detail.course, detail.enrollment.as_ref()),
        units,
    }))
}

#[utoipa::path(get, path = "/api/v1/lessons/{lesson_id}", tag = "learning",
    params(("lesson_id" = Uuid, Path, description = "Lesson id")),
    responses(
        (status = 200, description = "Lesson with exercises, answers stripped", body = LessonView),
        (status = 404, description = "Lesson not found", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn lesson(
    State(state): State<AppState>,
    Path(lesson_id): Path<Uuid>,
) -> Result<Json<LessonView>, ApiError> {
    let deps = learning(&state)?;
    let content = lingua_application::learning::lesson(deps, lesson_id).await?;
    Ok(Json(lesson_view(content)))
}

#[utoipa::path(post, path = "/api/v1/courses/{course_id}/enroll", tag = "learning",
    params(("course_id" = Uuid, Path, description = "Course id")),
    responses(
        (status = 200, description = "Enrollment (created or existing)", body = EnrollmentView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 404, description = "Course not found", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn enroll(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(course_id): Path<Uuid>,
) -> Result<Json<EnrollmentView>, ApiError> {
    let deps = learning(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let enrollment = lingua_application::learning::enroll(deps, user.id(), course_id).await?;
    Ok(Json(enrollment_view(enrollment)))
}

#[utoipa::path(post, path = "/api/v1/lessons/{lesson_id}/attempts", tag = "learning",
    params(("lesson_id" = Uuid, Path, description = "Lesson id")),
    request_body = SubmitAttemptRequest,
    responses(
        (status = 200, description = "Attempt graded and recorded", body = AttemptResultView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 404, description = "Lesson not found", body = lingua_api_contracts::ProblemDetails),
        (status = 409, description = "Not enrolled in the course", body = lingua_api_contracts::ProblemDetails),
        (status = 422, description = "Invalid answers", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn submit_attempt(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(lesson_id): Path<Uuid>,
    Json(body): Json<SubmitAttemptRequest>,
) -> Result<Json<AttemptResultView>, ApiError> {
    let deps = learning(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let answers: Vec<AnswerSubmission> = body
        .answers
        .into_iter()
        .map(
            |AnswerInput {
                 exercise_id,
                 selected_option_id,
                 text,
                 tokens,
                 pairs,
             }| AnswerSubmission {
                exercise_id,
                selected_option_id,
                text,
                tokens,
                pairs: pairs
                    .into_iter()
                    .map(|PairAnswer { left_id, right_id }| (left_id, right_id))
                    .collect(),
            },
        )
        .collect();
    let outcome =
        lingua_application::learning::submit(deps, user.id(), lesson_id, &answers).await?;
    Ok(Json(AttemptResultView {
        attempt_id: outcome.attempt_id,
        points: outcome.points,
        max_points: outcome.max_points,
        score_basis_points: outcome.score_basis_points,
        passed: outcome.passed,
        xp_earned: outcome.xp_earned,
        correct_count: outcome.correct_count,
        total_exercises: outcome.total_exercises,
        exercises: outcome
            .results
            .into_iter()
            .map(|result| ExerciseResultView {
                exercise_id: result.exercise_id,
                is_correct: result.is_correct,
                awarded_percent: result.awarded_percent,
                feedback: result.feedback.to_owned(),
                correct_option_id: result.correct_option_id,
                correct_tokens: result.correct_tokens,
                correct_pairs: result
                    .correct_pairs
                    .into_iter()
                    .map(|(left_id, right_id)| PairAnswer { left_id, right_id })
                    .collect(),
            })
            .collect(),
        enrollment: outcome.enrollment.map(enrollment_view),
        total_xp: outcome.total_xp,
        level: outcome.level,
        current_streak_days: outcome.streak.current_days,
        longest_streak_days: outcome.streak.longest_days,
    }))
}

#[utoipa::path(get, path = "/api/v1/me/enrollments", tag = "learning",
    params(("page" = Option<u32>, Query), ("page_size" = Option<u32>, Query)),
    responses(
        (status = 200, description = "My enrollments", body = Page<EnrollmentView>),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn my_enrollments(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<PageQuery>,
) -> Result<Json<Page<EnrollmentView>>, ApiError> {
    let deps = learning(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let rows = deps.repo.enrollments(user.id()).await?;
    Ok(Json(page_of(
        rows.into_iter().map(enrollment_view).collect(),
        &query,
    )?))
}

#[utoipa::path(get, path = "/api/v1/me/progress", tag = "learning",
    responses(
        (status = 200, description = "XP, streak and enrollment progress", body = MyProgressView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails)
    ))]
pub(crate) async fn my_progress(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<MyProgressView>, ApiError> {
    let deps = learning(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let (stats, enrollments) = lingua_application::learning::progress(deps, user.id()).await?;
    Ok(Json(MyProgressView {
        total_xp: stats.total_xp,
        level: stats.level,
        xp_today: stats.xp_today,
        daily_goal_xp: deps.policy.daily_goal_xp,
        streak: StreakView {
            current_days: stats.streak.current_days,
            longest_days: stats.streak.longest_days,
            last_activity_date: stats.streak.last_activity_date,
        },
        enrollments: enrollments.into_iter().map(enrollment_view).collect(),
    }))
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/languages", get(languages))
        .route("/courses", get(courses))
        .route("/courses/{course_id}", get(course_detail))
        .route("/lessons/{lesson_id}", get(lesson))
        .route("/courses/{course_id}/enroll", post(enroll))
        .route("/lessons/{lesson_id}/attempts", post(submit_attempt))
        .route("/me/enrollments", get(my_enrollments))
        .route("/me/progress", get(my_progress))
}
