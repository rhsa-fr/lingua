//! `/api/v1/auth/*` — thin HTTP shells over `lingua_application::auth`.
//!
//! Handlers only translate HTTP to use-case input and back; all rules live in
//! the application layer. When the server runs without a database the router
//! stays empty, so these paths answer 404 instead of fake data.

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, post};
use axum::{Json, Router};
use lingua_api_contracts::{LoginRequest, RefreshRequest, RegisterRequest, TokenPair, UserView};

use crate::error::ApiError;
use crate::state::AppState;

/// The `AuthDeps` bundle or an honest "not available" error.
pub(crate) fn deps(state: &AppState) -> Result<&lingua_application::auth::AuthDeps, ApiError> {
    state
        .auth()
        .ok_or_else(|| ApiError::App(lingua_application::AppError::Unavailable("database")))
}

/// Resolves the bearer token to a live user, or `Unauthenticated`.
///
/// This is the only place a request turns a token into an identity; handlers
/// never accept a user id from the client.
pub(crate) async fn current_user(
    state: &AppState,
    headers: &axum::http::HeaderMap,
) -> Result<lingua_domain::identity::User, ApiError> {
    let deps = deps(state)?;
    let token = bearer_token(headers).ok_or(lingua_application::AppError::Unauthenticated)?;
    let session_id = deps
        .sessions
        .session_id_for_access_token(token)
        .await?
        .ok_or(lingua_application::AppError::Unauthenticated)?;
    let user_id = deps
        .sessions
        .user_id_for_session(session_id)
        .await?
        .ok_or(lingua_application::AppError::Unauthenticated)?;
    deps.users
        .find_by_id(user_id)
        .await?
        .ok_or_else(|| lingua_application::AppError::Unauthenticated.into())
}

#[utoipa::path(post, path = "/api/v1/auth/register", tag = "auth",
    request_body = RegisterRequest,
    responses(
        (status = 201, description = "Account created, pending email verification", body = UserView),
        (status = 409, description = "Email already registered", body = lingua_api_contracts::ProblemDetails),
        (status = 422, description = "Validation failed", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterRequest>,
) -> Result<(StatusCode, Json<UserView>), ApiError> {
    let deps = deps(&state)?;
    let user =
        lingua_application::auth::register(deps, &body.email, &body.password, &body.display_name)
            .await?;
    Ok((
        StatusCode::CREATED,
        Json(UserView {
            id: user.id(),
            email: user.email().as_str().to_owned(),
            display_name: body.display_name,
            status: user.status().as_str().to_owned(),
            created_at: user.created_at(),
        }),
    ))
}

#[utoipa::path(post, path = "/api/v1/auth/login", tag = "auth",
    request_body = LoginRequest,
    responses(
        (status = 200, description = "Session issued", body = TokenPair),
        (status = 401, description = "Invalid credentials", body = lingua_api_contracts::ProblemDetails),
        (status = 403, description = "Email not verified or account suspended", body = lingua_api_contracts::ProblemDetails),
        (status = 429, description = "Account locked", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginRequest>,
) -> Result<Json<TokenPair>, ApiError> {
    let deps = deps(&state)?;
    let issued = lingua_application::auth::login(
        deps,
        &body.email,
        &body.password,
        body.device_label.as_deref(),
    )
    .await?;
    Ok(Json(TokenPair {
        access_token: issued.access_token,
        refresh_token: issued.refresh_token,
        access_expires_at: issued.access_expires_at,
        refresh_expires_at: issued.refresh_expires_at,
    }))
}

#[utoipa::path(post, path = "/api/v1/auth/refresh", tag = "auth",
    request_body = RefreshRequest,
    responses(
        (status = 200, description = "Rotated token pair", body = TokenPair),
        (status = 401, description = "Refresh token invalid, expired or replayed", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn refresh(
    State(state): State<AppState>,
    Json(body): Json<RefreshRequest>,
) -> Result<Json<TokenPair>, ApiError> {
    let deps = deps(&state)?;
    let issued = lingua_application::auth::refresh(deps, &body.refresh_token).await?;
    Ok(Json(TokenPair {
        access_token: issued.access_token,
        refresh_token: issued.refresh_token,
        access_expires_at: issued.access_expires_at,
        refresh_expires_at: issued.refresh_expires_at,
    }))
}

#[utoipa::path(post, path = "/api/v1/auth/logout", tag = "auth",
    request_body = RefreshRequest,
    responses(
        (status = 204, description = "Session revoked"),
        (status = 401, description = "Invalid refresh token", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn logout(
    State(state): State<AppState>,
    Json(body): Json<RefreshRequest>,
) -> Result<StatusCode, ApiError> {
    let deps = deps(&state)?;
    // Revoking by the session that owns this refresh token is the only
    // identity we trust: a client-supplied session id could log out a victim.
    let session_id = deps
        .sessions
        .session_id_for_refresh_token(&body.refresh_token)
        .await?
        .ok_or(lingua_application::AppError::Unauthenticated)?;
    lingua_application::auth::logout(deps, session_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[utoipa::path(get, path = "/api/v1/auth/me", tag = "auth",
    responses(
        (status = 200, description = "Current user", body = UserView),
        (status = 401, description = "No valid session", body = lingua_api_contracts::ProblemDetails),
    ))]
pub(crate) async fn me(
    State(state): State<AppState>,
    headers: axum::http::HeaderMap,
) -> Result<Json<UserView>, ApiError> {
    let user = current_user(&state, &headers).await?;
    let deps = deps(&state)?;
    let display_name = deps
        .users
        .display_name(user.id())
        .await?
        .unwrap_or_else(|| user.email().as_str().to_owned());
    Ok(Json(UserView {
        id: user.id(),
        email: user.email().as_str().to_owned(),
        display_name,
        status: user.status().as_str().to_owned(),
        created_at: user.created_at(),
    }))
}

pub(crate) fn bearer_token(headers: &axum::http::HeaderMap) -> Option<&str> {
    headers
        .get(axum::http::header::AUTHORIZATION)?
        .to_str()
        .ok()?
        .strip_prefix("Bearer ")
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/v1/auth/register", post(register))
        .route("/api/v1/auth/login", post(login))
        .route("/api/v1/auth/refresh", post(refresh))
        .route("/api/v1/auth/logout", post(logout))
        .route("/api/v1/auth/me", get(me))
}
