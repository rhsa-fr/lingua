//! `/api/v1/review/*` — spaced-repetition review queue and grading.
//!
//! The queue is capped by the learner's `review_cards_per_day` preference and
//! resets at local midnight in their timezone. Grades map onto the SM-2
//! scheduler in `lingua-spaced-repetition`; the server owns all scheduling and
//! limits, never the client.

use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::{Json, Router};
use lingua_api_contracts::{
    GradeReviewRequest, Page, PageQuery, ReviewCardView, ReviewGradeInput, ReviewResultView,
    ReviewSummaryView,
};
use lingua_application::ports::DueCardRow;
use lingua_application::review::{ReviewDeps, ReviewGrade as Grade};
use uuid::Uuid;

use crate::error::ApiError;
use crate::routes::auth;
use crate::state::AppState;

fn review(state: &AppState) -> Result<&ReviewDeps, ApiError> {
    state
        .review()
        .ok_or_else(|| ApiError::App(lingua_application::AppError::Unavailable("database")))
}

fn card_view(row: DueCardRow) -> ReviewCardView {
    ReviewCardView {
        id: row.card_id,
        vocabulary_entry_id: row.vocabulary_entry_id,
        term: row.term,
        reading: row.reading,
        romanization: row.romanization,
        part_of_speech: row.part_of_speech,
        definition: row.definition,
        definition_locale: row.definition_locale,
        example_sentence: row.example_sentence,
        example_translation: row.example_translation,
        language_code: row.language_code,
        language_name: row.language_name,
        text_direction: row.text_direction,
        illustration_key: row.illustration_key,
        ease_factor: row.ease_factor,
        interval_days: row.interval_days,
        repetitions: row.repetitions,
        lapses: row.lapses,
        due_at: row.due_at,
    }
}

fn grade_of(input: ReviewGradeInput) -> Grade {
    match input {
        ReviewGradeInput::Again => Grade::Again,
        ReviewGradeInput::Hard => Grade::Hard,
        ReviewGradeInput::Good => Grade::Good,
        ReviewGradeInput::Easy => Grade::Easy,
    }
}

fn input_of(grade: Grade) -> ReviewGradeInput {
    match grade {
        Grade::Again => ReviewGradeInput::Again,
        Grade::Hard => ReviewGradeInput::Hard,
        Grade::Good => ReviewGradeInput::Good,
        Grade::Easy => ReviewGradeInput::Easy,
    }
}

#[utoipa::path(get, path = "/api/v1/review/summary", tag = "review",
    responses(
        (status = 200, description = "Review queue summary for today", body = ReviewSummaryView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn summary(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<ReviewSummaryView>, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let row = lingua_application::review::summary(deps, user.id()).await?;
    Ok(Json(ReviewSummaryView {
        due_count: row.due_count,
        total_cards: row.total_cards,
        suspended_cards: row.suspended_cards,
        reviewed_today: row.reviewed_today,
        daily_limit: row.daily_limit,
    }))
}

#[utoipa::path(get, path = "/api/v1/review/due", tag = "review",
    params(("page" = Option<u32>, Query), ("page_size" = Option<u32>, Query)),
    responses(
        (status = 200, description = "Due review cards, limited by the remaining daily quota", body = Page<ReviewCardView>),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn due(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<PageQuery>,
) -> Result<Json<Page<ReviewCardView>>, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let (limit, offset) = query
        .limit_offset()
        .map_err(|detail| ApiError::BadRequest {
            detail: detail.to_owned(),
        })?;
    let (cards, due_count) =
        lingua_application::review::due_cards(deps, user.id(), limit, offset).await?;
    Ok(Json(Page {
        items: cards.into_iter().map(card_view).collect(),
        page: query.page,
        page_size: query.page_size,
        total: u64::from(due_count),
    }))
}

#[utoipa::path(get, path = "/api/v1/review/suspended", tag = "review",
    params(("page" = Option<u32>, Query), ("page_size" = Option<u32>, Query)),
    responses(
        (status = 200, description = "Suspended review cards that can be resumed", body = Page<ReviewCardView>),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn suspended(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<PageQuery>,
) -> Result<Json<Page<ReviewCardView>>, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let (limit, offset) = query
        .limit_offset()
        .map_err(|detail| ApiError::BadRequest {
            detail: detail.to_owned(),
        })?;
    let (cards, total) =
        lingua_application::review::suspended_cards(deps, user.id(), limit, offset).await?;
    Ok(Json(Page {
        items: cards.into_iter().map(card_view).collect(),
        page: query.page,
        page_size: query.page_size,
        total: u64::from(total),
    }))
}

#[utoipa::path(post, path = "/api/v1/review/{card_id}/grade", tag = "review",
    params(("card_id" = Uuid, Path, description = "Review card id")),
    request_body = GradeReviewRequest,
    responses(
        (status = 200, description = "Grade recorded and next due date computed", body = ReviewResultView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 404, description = "Card not found", body = lingua_api_contracts::ProblemDetails),
        (status = 409, description = "Card is suspended", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn grade(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(card_id): Path<Uuid>,
    Json(body): Json<GradeReviewRequest>,
) -> Result<Json<ReviewResultView>, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let outcome = lingua_application::review::grade_card(
        deps,
        user.id(),
        card_id,
        grade_of(body.grade),
        body.response_ms,
    )
    .await?;
    Ok(Json(ReviewResultView {
        card_id: outcome.card_id,
        grade: input_of(outcome.grade),
        ease_factor: outcome.ease_factor,
        interval_days: outcome.interval_days,
        repetitions: outcome.repetitions,
        lapses: outcome.lapses,
        due_at: outcome.due_at,
        reviewed_today: outcome.reviewed_today,
        due_count: outcome.due_count,
    }))
}

#[utoipa::path(post, path = "/api/v1/review/{card_id}/suspend", tag = "review",
    params(("card_id" = Uuid, Path, description = "Review card id")),
    responses(
        (status = 204, description = "Card suspended and removed from the queue"),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 404, description = "Card not found", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn suspend(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(card_id): Path<Uuid>,
) -> Result<StatusCode, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    lingua_application::review::set_suspended(deps, user.id(), card_id, true).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(post, path = "/api/v1/review/{card_id}/resume", tag = "review",
    params(("card_id" = Uuid, Path, description = "Review card id")),
    responses(
        (status = 204, description = "Card resumed into the queue"),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 404, description = "Card not found", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn resume(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(card_id): Path<Uuid>,
) -> Result<StatusCode, ApiError> {
    let deps = review(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    lingua_application::review::set_suspended(deps, user.id(), card_id, false).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/review/summary", get(summary))
        .route("/review/due", get(due))
        .route("/review/suspended", get(suspended))
        .route("/review/{card_id}/grade", post(grade))
        .route("/review/{card_id}/suspend", post(suspend))
        .route("/review/{card_id}/resume", post(resume))
}
