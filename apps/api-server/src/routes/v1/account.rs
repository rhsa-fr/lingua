//! `/api/v1/me/profile` and `/api/v1/me/password` — account settings.
//!
//! Profile updates are full replacements (`PUT`) so the client always sends a
//! complete, validated preference set; password changes require the current
//! password and revoke every other session.

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{post, put};
use axum::{Json, Router};
use lingua_api_contracts::{ChangePasswordRequest, ProfileView, UpdateProfileRequest};

use crate::error::ApiError;
use crate::routes::auth;
use crate::state::AppState;

fn profile_deps(state: &AppState) -> Result<&lingua_application::profile::ProfileDeps, ApiError> {
    state
        .profile()
        .ok_or_else(|| ApiError::App(lingua_application::AppError::Unavailable("database")))
}

fn profile_view(row: lingua_application::ports::ProfileRow) -> ProfileView {
    ProfileView {
        id: row.user_id,
        email: row.email,
        status: row.status,
        display_name: row.display_name,
        bio: row.bio,
        country_code: row.country_code,
        birth_year: row.birth_year,
        timezone: row.timezone,
        daily_goal_minutes: row.daily_goal_minutes,
        new_cards_per_day: row.new_cards_per_day,
        review_cards_per_day: row.review_cards_per_day,
        ui_locale: row.ui_locale,
        theme: row.theme,
        reduced_motion: row.reduced_motion,
        audio_autoplay: row.audio_autoplay,
        show_romanization: row.show_romanization,
        created_at: row.created_at,
    }
}

#[utoipa::path(get, path = "/api/v1/me/profile", tag = "account",
    responses(
        (status = 200, description = "Current profile and learner preferences", body = ProfileView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 503, description = "Account storage unavailable", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn get_profile(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<ProfileView>, ApiError> {
    let deps = profile_deps(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let row = lingua_application::profile::get_profile(deps, user.id()).await?;
    Ok(Json(profile_view(row)))
}

#[utoipa::path(put, path = "/api/v1/me/profile", tag = "account",
    request_body = UpdateProfileRequest,
    responses(
        (status = 200, description = "Profile replaced with the validated payload", body = ProfileView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 422, description = "Validation failed", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn update_profile(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<UpdateProfileRequest>,
) -> Result<Json<ProfileView>, ApiError> {
    let deps = profile_deps(&state)?;
    let user = auth::current_user(&state, &headers).await?;
    let input = lingua_application::profile::ProfileInput {
        display_name: body.display_name,
        bio: body.bio,
        country_code: body.country_code,
        birth_year: body.birth_year,
        timezone: body.timezone,
        daily_goal_minutes: body.daily_goal_minutes,
        new_cards_per_day: body.new_cards_per_day,
        review_cards_per_day: body.review_cards_per_day,
        ui_locale: body.ui_locale,
        theme: body.theme,
        reduced_motion: body.reduced_motion,
        audio_autoplay: body.audio_autoplay,
        show_romanization: body.show_romanization,
    };
    let row = lingua_application::profile::update_profile(deps, user.id(), input).await?;
    Ok(Json(profile_view(row)))
}

#[utoipa::path(post, path = "/api/v1/me/password", tag = "account",
    request_body = ChangePasswordRequest,
    responses(
        (status = 204, description = "Password changed; other sessions revoked"),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
        (status = 422, description = "Current password wrong or new password invalid", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn change_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<ChangePasswordRequest>,
) -> Result<StatusCode, ApiError> {
    let deps = auth::deps(&state)?;
    let (user, session_id) = auth::current_user_with_session(&state, &headers).await?;
    lingua_application::auth::change_password(
        deps,
        user.id(),
        session_id,
        &body.current_password,
        &body.new_password,
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/me/profile", put(update_profile).get(get_profile))
        .route("/me/password", post(change_password))
}
