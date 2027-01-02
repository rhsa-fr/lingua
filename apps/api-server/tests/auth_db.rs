//! Auth against a real PostgreSQL database.
//!
//! Runs only when `TEST_DATABASE_URL` is set, so `cargo test` stays green on a
//! machine without a database. When the URL is set, connection, migration and
//! reset failures panic instead of silently skipping assertions.
//! `scripts/` or CI provides the URL; see `.env.example`.

use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use lingua_app::{AppState, Config, app};
use lingua_infrastructure::hasher::SystemClock;
use lingua_infrastructure::session_store::SessionTtl;
use lingua_infrastructure::{Argon2PasswordHasher, Database, PgSessionStore, PgUserRepository};
use serde_json::{Value, json};
use tower::ServiceExt as _;

async fn test_state() -> Option<AppState> {
    let url = std::env::var("TEST_DATABASE_URL").ok()?;
    let database = Database::connect(&url, 4).await.unwrap_or_else(|error| {
        panic!("TEST_DATABASE_URL is set but connection failed: {error:?}")
    });
    database
        .migrate()
        .await
        .unwrap_or_else(|error| panic!("database migrations failed: {error:?}"));
    let pool = database.pool().clone();
    // Each run starts from empty identity tables; the database is disposable.
    sqlx::query(
        "TRUNCATE refresh_tokens, sessions, email_verifications, user_profiles, users CASCADE",
    )
    .execute(&pool)
    .await
    .unwrap_or_else(|error| panic!("test database reset failed: {error:?}"));

    let mut config = Config::for_tests();
    config.database_url = Some(url);
    config.auth.argon2_memory_kib = 8 * 1024;
    config.auth.argon2_iterations = 1;
    let hasher = Argon2PasswordHasher::new(lingua_authentication::Argon2Config {
        memory_kib: 8 * 1024,
        iterations: 1,
        parallelism: 1,
    });
    Some(AppState::with_auth(
        config,
        Arc::new(PgUserRepository::new(pool.clone())),
        Arc::new(hasher),
        Arc::new(PgSessionStore::new(pool, SessionTtl::default())),
        Arc::new(SystemClock),
    ))
}

async fn post(state: AppState, uri: &str, body: Value) -> (StatusCode, Value) {
    let request = Request::builder()
        .method("POST")
        .uri(uri)
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap();
    let response = app(state).oneshot(request).await.unwrap();
    let status = response.status();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

const PASSWORD: &str = "correct horse battery staple";

#[tokio::test]
async fn register_then_login_with_verified_account() {
    let Some(state) = test_state().await else {
        return;
    };
    let email = "learner@example.com";
    let (status, body) = post(
        state.clone(),
        "/api/v1/auth/register",
        json!({"email": email, "password": PASSWORD, "display_name": "Learner"}),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    assert_eq!(body["status"], "pending_verification");

    // Unverified accounts cannot log in.
    let (status, _) = post(
        state.clone(),
        "/api/v1/auth/login",
        json!({"email": email, "password": PASSWORD}),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Activate directly (the email link flow needs an SMTP sink).
    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let database = Database::connect(&url, 2).await.unwrap();
    sqlx::query("UPDATE users SET status = 'active', email_verified_at = now() WHERE email = $1")
        .bind(email)
        .execute(database.pool())
        .await
        .unwrap();

    let (status, body) = post(
        state,
        "/api/v1/auth/login",
        json!({"email": email, "password": PASSWORD}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["access_token"].as_str().is_some_and(|t| !t.is_empty()));
    assert!(
        body["refresh_token"]
            .as_str()
            .is_some_and(|t| !t.is_empty())
    );
}

#[tokio::test]
async fn duplicate_registration_is_a_conflict() {
    let Some(state) = test_state().await else {
        return;
    };
    let body = json!({"email": "dup@example.com", "password": PASSWORD, "display_name": "D"});
    assert_eq!(
        post(state.clone(), "/api/v1/auth/register", body.clone())
            .await
            .0,
        StatusCode::CREATED
    );
    assert_eq!(
        post(state, "/api/v1/auth/register", body).await.0,
        StatusCode::CONFLICT
    );
}

#[tokio::test]
async fn wrong_password_is_401_and_five_failures_lock_the_account() {
    let Some(state) = test_state().await else {
        return;
    };
    let email = "lock@example.com";
    post(
        state.clone(),
        "/api/v1/auth/register",
        json!({"email": email, "password": PASSWORD, "display_name": "L"}),
    )
    .await;

    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let database = Database::connect(&url, 2).await.unwrap();
    sqlx::query("UPDATE users SET status = 'active', email_verified_at = now() WHERE email = $1")
        .bind(email)
        .execute(database.pool())
        .await
        .unwrap();

    for _ in 0..4 {
        let (status, _) = post(
            state.clone(),
            "/api/v1/auth/login",
            json!({"email": email, "password": "wrong password twelve"}),
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }
    // Fifth failure trips the lockout; the next attempt is 429 even with the
    // right password (AC-AUTH-03).
    assert_eq!(
        post(
            state.clone(),
            "/api/v1/auth/login",
            json!({"email": email, "password": "wrong password twelve"}),
        )
        .await
        .0,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        post(
            state,
            "/api/v1/auth/login",
            json!({"email": email, "password": PASSWORD}),
        )
        .await
        .0,
        StatusCode::TOO_MANY_REQUESTS
    );
}

#[tokio::test]
async fn refresh_rotates_and_replay_revokes_the_family() {
    let Some(state) = test_state().await else {
        return;
    };
    let email = "rotate@example.com";
    post(
        state.clone(),
        "/api/v1/auth/register",
        json!({"email": email, "password": PASSWORD, "display_name": "R"}),
    )
    .await;
    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let database = Database::connect(&url, 2).await.unwrap();
    sqlx::query("UPDATE users SET status = 'active', email_verified_at = now() WHERE email = $1")
        .bind(email)
        .execute(database.pool())
        .await
        .unwrap();

    let (_, login) = post(
        state.clone(),
        "/api/v1/auth/login",
        json!({"email": email, "password": PASSWORD}),
    )
    .await;
    let first = login["refresh_token"].as_str().unwrap().to_owned();

    let (status, rotated) = post(
        state.clone(),
        "/api/v1/auth/refresh",
        json!({"refresh_token": first}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let second = rotated["refresh_token"].as_str().unwrap().to_owned();
    assert_ne!(first, second);

    // Replaying the consumed token is treated as theft: 401 and the whole
    // family is revoked, so the legitimately rotated token dies too.
    assert_eq!(
        post(
            state.clone(),
            "/api/v1/auth/refresh",
            json!({"refresh_token": first}),
        )
        .await
        .0,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        post(
            state,
            "/api/v1/auth/refresh",
            json!({"refresh_token": second})
        )
        .await
        .0,
        StatusCode::UNAUTHORIZED
    );
}

#[tokio::test]
async fn me_returns_the_authenticated_user_and_logout_revokes() {
    let Some(state) = test_state().await else {
        return;
    };
    let email = "me@example.com";
    post(
        state.clone(),
        "/api/v1/auth/register",
        json!({"email": email, "password": PASSWORD, "display_name": "Me Myself"}),
    )
    .await;
    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let database = Database::connect(&url, 2).await.unwrap();
    sqlx::query("UPDATE users SET status = 'active', email_verified_at = now() WHERE email = $1")
        .bind(email)
        .execute(database.pool())
        .await
        .unwrap();

    let (_, login) = post(
        state.clone(),
        "/api/v1/auth/login",
        json!({"email": email, "password": PASSWORD}),
    )
    .await;
    let access = login["access_token"].as_str().unwrap().to_owned();
    let refresh = login["refresh_token"].as_str().unwrap().to_owned();

    let request = Request::builder()
        .uri("/api/v1/auth/me")
        .header("authorization", format!("Bearer {access}"))
        .body(Body::empty())
        .unwrap();
    let response = app(state.clone()).oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let me: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(me["email"], email);
    assert_eq!(me["display_name"], "Me Myself");

    assert_eq!(
        post(
            state.clone(),
            "/api/v1/auth/logout",
            json!({"refresh_token": refresh}),
        )
        .await
        .0,
        StatusCode::NO_CONTENT
    );

    // The old access token must be dead after logout (FR-AUTH-07).
    let request = Request::builder()
        .uri("/api/v1/auth/me")
        .header("authorization", format!("Bearer {access}"))
        .body(Body::empty())
        .unwrap();
    assert_eq!(
        app(state).oneshot(request).await.unwrap().status(),
        StatusCode::UNAUTHORIZED
    );
}
