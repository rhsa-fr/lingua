//! Integration coverage for account completion (email verification, password
//! reset/change, profile/preferences), auth rate limiting and the
//! vocabulary/SRS review flow, all against real PostgreSQL.
//!
//! Like the other `*_db.rs` suites this is a no-op when `TEST_DATABASE_URL` is
//! absent. When it is set, setup failures panic instead of silently passing.
//! Tests inside the file share one database under a mutex.

use std::sync::{Arc, OnceLock};

use axum::body::Body;
use axum::http::{HeaderMap, Request, StatusCode};
use lingua_app::state::auth_policy;
use lingua_app::{AppState, Config, app};
use lingua_application::auth::AuthDeps;
use lingua_application::learning::LearningPolicy;
use lingua_application::ports::{EmailSender, RateLimiter};
use lingua_infrastructure::hasher::SystemClock;
use lingua_infrastructure::session_store::SessionTtl;
use lingua_infrastructure::{
    Argon2PasswordHasher, Database, InMemoryEmailSender, PgLearningRepository, PgProfileRepository,
    PgRateLimiter, PgReviewRepository, PgSessionStore, PgUserRepository,
};
use serde_json::{Value, json};
use sqlx::postgres::PgPool;
use tokio::sync::{Mutex, MutexGuard};
use tower::ServiceExt as _;

const COURSE_JA: &str = "018f0000-0000-7000-8000-000000000201";
const LESSON_MEET: &str = "018f0000-0000-7000-8000-000000000402";
const PASSWORD: &str = "correct horse battery staple";
const NEW_PASSWORD: &str = "a brand new passphrase 2027";

async fn lock() -> MutexGuard<'static, ()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(())).lock().await
}

struct Harness {
    state: AppState,
    pool: PgPool,
    email: Arc<InMemoryEmailSender>,
}

fn hasher() -> Argon2PasswordHasher {
    Argon2PasswordHasher::new(lingua_authentication::Argon2Config {
        memory_kib: 8 * 1024,
        iterations: 1,
        parallelism: 1,
    })
}

async fn harness(rate_limit_per_minute: u32) -> Option<Harness> {
    let url = std::env::var("TEST_DATABASE_URL").ok()?;
    lingua_app::init_tracing();
    let database = Database::connect(&url, 4).await.unwrap_or_else(|error| {
        panic!("TEST_DATABASE_URL is set but connection failed: {error:?}")
    });
    database
        .migrate()
        .await
        .unwrap_or_else(|error| panic!("database migrations failed: {error:?}"));
    let pool = database.pool().clone();
    // Users and languages cascade to every dependent table (content, sessions,
    // profile, vocabulary, review); rate-limit counters are independent.
    sqlx::query("TRUNCATE users, languages, rate_limit_counters CASCADE")
        .execute(&pool)
        .await
        .unwrap_or_else(|error| panic!("test database reset failed: {error:?}"));
    sqlx::raw_sql(include_str!("../../../fixtures/seed_dev.sql"))
        .execute(&pool)
        .await
        .unwrap_or_else(|error| panic!("seed_dev.sql failed to apply: {error:?}"));

    let mut config = Config::for_tests();
    config.database_url = Some(url);
    config.auth.argon2_memory_kib = 8 * 1024;
    config.auth.argon2_iterations = 1;
    config.rate_limit.auth_per_minute = rate_limit_per_minute;

    let clock = Arc::new(SystemClock);
    let email = Arc::new(InMemoryEmailSender::new());
    let rate_limiter: Option<Arc<dyn RateLimiter>> = if rate_limit_per_minute > 0 {
        Some(Arc::new(PgRateLimiter::new(pool.clone())))
    } else {
        None
    };
    let auth = AuthDeps {
        users: Arc::new(PgUserRepository::new(pool.clone())),
        hasher: Arc::new(hasher()),
        sessions: Arc::new(PgSessionStore::new(pool.clone(), SessionTtl::default())),
        clock: clock.clone(),
        email: email.clone() as Arc<dyn EmailSender>,
        rate_limiter,
        web_app_url: config.web_app_url.clone(),
        policy: auth_policy(&config),
    };
    let state = AppState::with_auth_deps(config, auth)
        .with_learning(
            Arc::new(PgLearningRepository::new(pool.clone())),
            clock.clone(),
            LearningPolicy::default(),
        )
        .with_profile(
            Arc::new(PgProfileRepository::new(pool.clone())),
            clock.clone(),
        )
        .with_review(Arc::new(PgReviewRepository::new(pool.clone())), clock);
    Some(Harness { state, pool, email })
}

struct Reply {
    status: StatusCode,
    body: Value,
    headers: HeaderMap,
}

async fn call(
    state: &AppState,
    method: &str,
    uri: &str,
    body: Option<Value>,
    bearer: Option<&str>,
) -> Reply {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(token) = bearer {
        builder = builder.header("authorization", format!("Bearer {token}"));
    }
    let request = match body {
        Some(value) => builder
            .header("content-type", "application/json")
            .body(Body::from(value.to_string()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    };
    let response = app(state.clone()).oneshot(request).await.unwrap();
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    Reply {
        status,
        body,
        headers,
    }
}

fn token_from_last_email(email: &InMemoryEmailSender) -> String {
    let message = email
        .messages()
        .last()
        .cloned()
        .expect("expected an outbound email");
    let marker = "token=";
    let start = message
        .text_body
        .find(marker)
        .unwrap_or_else(|| panic!("no token link in email: {}", message.text_body))
        + marker.len();
    message.text_body[start..]
        .chars()
        .take_while(|ch| ch.is_ascii_alphanumeric())
        .collect()
}

async fn register_and_verify(h: &Harness, email: &str, display_name: &str) -> String {
    let reply = call(
        &h.state,
        "POST",
        "/api/v1/auth/register",
        Some(json!({
            "email": email,
            "password": PASSWORD,
            "display_name": display_name,
        })),
        None,
    )
    .await;
    assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.body);
    let token = token_from_last_email(&h.email);
    let verified = call(
        &h.state,
        "POST",
        "/api/v1/auth/verify-email",
        Some(json!({"token": token})),
        None,
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{}", verified.body);
    assert_eq!(verified.body["status"], "active");
    token
}

async fn login(h: &Harness, email: &str, password: &str) -> Value {
    let reply = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": password})),
        None,
    )
    .await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    reply.body
}

#[tokio::test]
async fn email_verification_flow_and_token_states() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let email = "verify@example.com";
    let registered = call(
        &h.state,
        "POST",
        "/api/v1/auth/register",
        Some(json!({"email": email, "password": PASSWORD, "display_name": "Verifier"})),
        None,
    )
    .await;
    assert_eq!(
        registered.status,
        StatusCode::CREATED,
        "{}",
        registered.body
    );
    assert_eq!(registered.body["status"], "pending_verification");
    assert_eq!(h.email.messages().len(), 1);
    assert_eq!(h.email.messages()[0].to, email);
    assert!(
        h.email.messages()[0]
            .text_body
            .contains("/verify-email?token=")
    );

    // Pending accounts cannot sign in until the email link is consumed.
    let blocked = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": PASSWORD})),
        None,
    )
    .await;
    assert_eq!(blocked.status, StatusCode::FORBIDDEN);
    assert_eq!(blocked.body["code"], "email_not_verified");

    let token = token_from_last_email(&h.email);
    let invalid = call(
        &h.state,
        "POST",
        "/api/v1/auth/verify-email",
        Some(json!({"token": "not-a-real-token"})),
        None,
    )
    .await;
    assert_eq!(invalid.status, StatusCode::BAD_REQUEST);
    assert_eq!(invalid.body["code"], "invalid_token");

    let verified = call(
        &h.state,
        "POST",
        "/api/v1/auth/verify-email",
        Some(json!({"token": token})),
        None,
    )
    .await;
    assert_eq!(verified.status, StatusCode::OK, "{}", verified.body);
    assert_eq!(verified.body["status"], "active");
    assert_eq!(verified.body["email"], email);

    // Single-use: replaying the consumed token is rejected.
    let replay = call(
        &h.state,
        "POST",
        "/api/v1/auth/verify-email",
        Some(json!({"token": token})),
        None,
    )
    .await;
    assert_eq!(replay.status, StatusCode::BAD_REQUEST);

    login(&h, email, PASSWORD).await;

    // Resending for an already-active account answers neutrally and sends
    // nothing, so the endpoint cannot be used to probe account state.
    let resend = call(
        &h.state,
        "POST",
        "/api/v1/auth/resend-verification",
        Some(json!({"email": email})),
        None,
    )
    .await;
    assert_eq!(resend.status, StatusCode::ACCEPTED);
    assert_eq!(h.email.messages().len(), 1);

    // An expired token is 410 Gone, not 400.
    let late_email = "expired@example.com";
    let late = call(
        &h.state,
        "POST",
        "/api/v1/auth/register",
        Some(json!({"email": late_email, "password": PASSWORD, "display_name": "Late"})),
        None,
    )
    .await;
    assert_eq!(late.status, StatusCode::CREATED);
    let expired_token = token_from_last_email(&h.email);
    sqlx::query(
        "UPDATE email_verifications SET issued_at = now() - interval '2 hours', \
         expires_at = now() - interval '1 hour' \
         WHERE user_id = (SELECT id FROM users WHERE email = $1)",
    )
    .bind(late_email)
    .execute(&h.pool)
    .await
    .unwrap();
    let expired = call(
        &h.state,
        "POST",
        "/api/v1/auth/verify-email",
        Some(json!({"token": expired_token})),
        None,
    )
    .await;
    assert_eq!(expired.status, StatusCode::GONE);
    assert_eq!(expired.body["code"], "token_expired");

    // Unknown address / invalid tokens still succeed neutrally on resend.
    let unknown = call(
        &h.state,
        "POST",
        "/api/v1/auth/resend-verification",
        Some(json!({"email": "nobody@example.com"})),
        None,
    )
    .await;
    assert_eq!(unknown.status, StatusCode::ACCEPTED);
}

#[tokio::test]
async fn password_reset_flow_revokes_sessions_and_validates_password() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let email = "reset@example.com";
    register_and_verify(&h, email, "Reset User").await;
    let session_a = login(&h, email, PASSWORD).await;
    let session_b = login(&h, email, PASSWORD).await;
    let access_a = session_a["access_token"].as_str().unwrap().to_owned();
    let refresh_b = session_b["refresh_token"].as_str().unwrap().to_owned();

    // Unknown email gets the same 202 and sends no mail.
    let before = h.email.messages().len();
    let unknown = call(
        &h.state,
        "POST",
        "/api/v1/auth/forgot-password",
        Some(json!({"email": "ghost@example.com"})),
        None,
    )
    .await;
    assert_eq!(unknown.status, StatusCode::ACCEPTED);
    assert_eq!(h.email.messages().len(), before);

    let forgot = call(
        &h.state,
        "POST",
        "/api/v1/auth/forgot-password",
        Some(json!({"email": email})),
        None,
    )
    .await;
    assert_eq!(forgot.status, StatusCode::ACCEPTED);
    assert_eq!(h.email.messages().len(), before + 1);
    assert!(
        h.email
            .messages()
            .last()
            .unwrap()
            .text_body
            .contains("/reset-password?token=")
    );
    let token = token_from_last_email(&h.email);

    // Policy is checked before the token is consumed, so a typo in the new
    // password does not burn the reset link.
    let weak = call(
        &h.state,
        "POST",
        "/api/v1/auth/reset-password",
        Some(json!({"token": token, "new_password": "short"})),
        None,
    )
    .await;
    assert_eq!(weak.status, StatusCode::UNPROCESSABLE_ENTITY);

    let reset = call(
        &h.state,
        "POST",
        "/api/v1/auth/reset-password",
        Some(json!({"token": token, "new_password": NEW_PASSWORD})),
        None,
    )
    .await;
    assert_eq!(reset.status, StatusCode::NO_CONTENT, "{}", reset.body);

    // Every existing session is dead.
    let me = call(&h.state, "GET", "/api/v1/auth/me", None, Some(&access_a)).await;
    assert_eq!(me.status, StatusCode::UNAUTHORIZED);
    let refresh = call(
        &h.state,
        "POST",
        "/api/v1/auth/refresh",
        Some(json!({"refresh_token": refresh_b})),
        None,
    )
    .await;
    assert_eq!(refresh.status, StatusCode::UNAUTHORIZED);

    // The token is single-use.
    let replay = call(
        &h.state,
        "POST",
        "/api/v1/auth/reset-password",
        Some(json!({"token": token, "new_password": NEW_PASSWORD})),
        None,
    )
    .await;
    assert_eq!(replay.status, StatusCode::BAD_REQUEST);
    assert_eq!(replay.body["code"], "invalid_token");

    let old_login = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": PASSWORD})),
        None,
    )
    .await;
    assert_eq!(old_login.status, StatusCode::UNAUTHORIZED);
    login(&h, email, NEW_PASSWORD).await;

    // An expired reset token answers 410 Gone.
    let forgot_again = call(
        &h.state,
        "POST",
        "/api/v1/auth/forgot-password",
        Some(json!({"email": email})),
        None,
    )
    .await;
    assert_eq!(forgot_again.status, StatusCode::ACCEPTED);
    let expired_token = token_from_last_email(&h.email);
    sqlx::query(
        "UPDATE password_reset_tokens SET issued_at = now() - interval '2 hours', \
         expires_at = now() - interval '1 hour' \
         WHERE user_id = (SELECT id FROM users WHERE email = $1)",
    )
    .bind(email)
    .execute(&h.pool)
    .await
    .unwrap();
    let expired = call(
        &h.state,
        "POST",
        "/api/v1/auth/reset-password",
        Some(json!({"token": expired_token, "new_password": NEW_PASSWORD})),
        None,
    )
    .await;
    assert_eq!(expired.status, StatusCode::GONE);
    assert_eq!(expired.body["code"], "token_expired");
}

#[tokio::test]
async fn auth_rate_limit_and_lockout_return_retry_after() {
    let _guard = lock().await;
    let Some(h) = harness(3).await else {
        return;
    };
    let email = "limit@example.com";
    register_and_verify(&h, email, "Limited").await;

    for _ in 0..3 {
        let reply = call(
            &h.state,
            "POST",
            "/api/v1/auth/login",
            Some(json!({"email": email, "password": "wrong password twelve"})),
            None,
        )
        .await;
        assert_eq!(reply.status, StatusCode::UNAUTHORIZED);
    }
    // Fourth request in the same fixed window is rate limited even with the
    // right password, and advertises Retry-After.
    let limited = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": PASSWORD})),
        None,
    )
    .await;
    assert_eq!(limited.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(limited.body["code"], "rate_limited");
    let retry_after = limited
        .headers
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<i64>().ok())
        .expect("Retry-After header");
    assert!((1..=60).contains(&retry_after), "{retry_after}");

    // Forgot-password is limited per identifier as well (separate bucket).
    for _ in 0..3 {
        let reply = call(
            &h.state,
            "POST",
            "/api/v1/auth/forgot-password",
            Some(json!({"email": "other@example.com"})),
            None,
        )
        .await;
        assert_eq!(reply.status, StatusCode::ACCEPTED);
    }
    let limited_forgot = call(
        &h.state,
        "POST",
        "/api/v1/auth/forgot-password",
        Some(json!({"email": "other@example.com"})),
        None,
    )
    .await;
    assert_eq!(limited_forgot.status, StatusCode::TOO_MANY_REQUESTS);
    assert!(limited_forgot.headers.contains_key("retry-after"));
}

#[tokio::test]
async fn account_lockout_reports_the_stored_until_with_retry_after() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let email = "lockout@example.com";
    register_and_verify(&h, email, "Lockout").await;
    for _ in 0..5 {
        let reply = call(
            &h.state,
            "POST",
            "/api/v1/auth/login",
            Some(json!({"email": email, "password": "wrong password twelve"})),
            None,
        )
        .await;
        assert_eq!(reply.status, StatusCode::UNAUTHORIZED);
    }
    let locked = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": PASSWORD})),
        None,
    )
    .await;
    assert_eq!(locked.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(locked.body["code"], "account_locked");
    let retry_after = locked
        .headers
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<i64>().ok())
        .expect("Retry-After header");
    let stored: Option<chrono::DateTime<chrono::Utc>> =
        sqlx::query_scalar("SELECT locked_until FROM users WHERE email = $1")
            .bind(email)
            .fetch_one(&h.pool)
            .await
            .unwrap();
    let remaining = (stored.expect("locked_until set") - chrono::Utc::now()).num_seconds();
    assert!(
        (retry_after - remaining).abs() <= 2,
        "retry_after={retry_after} stored_remaining={remaining}"
    );
}

#[tokio::test]
async fn profile_update_validation_and_password_change_keeps_current_session() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let email = "profile@example.com";
    register_and_verify(&h, email, "Profile User").await;
    let session_a = login(&h, email, PASSWORD).await;
    let session_b = login(&h, email, PASSWORD).await;
    let access_a = session_a["access_token"].as_str().unwrap().to_owned();
    let refresh_a = session_a["refresh_token"].as_str().unwrap().to_owned();
    let access_b = session_b["access_token"].as_str().unwrap().to_owned();
    let refresh_b = session_b["refresh_token"].as_str().unwrap().to_owned();

    let anonymous = call(&h.state, "GET", "/api/v1/me/profile", None, None).await;
    assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED);

    let profile = call(&h.state, "GET", "/api/v1/me/profile", None, Some(&access_a)).await;
    assert_eq!(profile.status, StatusCode::OK, "{}", profile.body);
    assert_eq!(profile.body["email"], email);
    assert_eq!(profile.body["display_name"], "Profile User");
    assert_eq!(profile.body["timezone"], "Asia/Jakarta");
    assert_eq!(profile.body["daily_goal_minutes"], 15);
    assert_eq!(profile.body["review_cards_per_day"], 100);
    assert_eq!(profile.body["ui_locale"], "id");

    let mut bad = json!({
        "display_name": "Profile User",
        "bio": null,
        "country_code": null,
        "birth_year": null,
        "timezone": "Mars/Olympus",
        "daily_goal_minutes": 30,
        "new_cards_per_day": 20,
        "review_cards_per_day": 50,
        "ui_locale": "id",
        "theme": "dark",
        "reduced_motion": false,
        "audio_autoplay": true,
        "show_romanization": true
    });
    let invalid = call(
        &h.state,
        "PUT",
        "/api/v1/me/profile",
        Some(bad.clone()),
        Some(&access_a),
    )
    .await;
    assert_eq!(invalid.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(invalid.body["code"], "validation_failed");
    assert!(invalid.body["errors"]["timezone"].is_array());

    bad["timezone"] = json!("Asia/Tokyo");
    bad["display_name"] = json!("  Renamed Learner  ");
    bad["bio"] = json!("  Belajar tiap pagi  ");
    bad["country_code"] = json!("id");
    bad["birth_year"] = json!(2000);
    bad["daily_goal_minutes"] = json!(30);
    bad["new_cards_per_day"] = json!(12);
    bad["review_cards_per_day"] = json!(50);
    bad["ui_locale"] = json!("en-US");
    bad["reduced_motion"] = json!(true);
    bad["audio_autoplay"] = json!(false);
    bad["show_romanization"] = json!(false);
    let updated = call(
        &h.state,
        "PUT",
        "/api/v1/me/profile",
        Some(bad),
        Some(&access_a),
    )
    .await;
    assert_eq!(updated.status, StatusCode::OK, "{}", updated.body);
    assert_eq!(updated.body["display_name"], "Renamed Learner");
    assert_eq!(updated.body["bio"], "Belajar tiap pagi");
    assert_eq!(updated.body["country_code"], "ID");
    assert_eq!(updated.body["timezone"], "Asia/Tokyo");
    assert_eq!(updated.body["daily_goal_minutes"], 30);
    assert_eq!(updated.body["new_cards_per_day"], 12);
    assert_eq!(updated.body["review_cards_per_day"], 50);
    assert_eq!(updated.body["ui_locale"], "en-US");
    assert_eq!(updated.body["theme"], "dark");
    assert_eq!(updated.body["reduced_motion"], true);
    assert_eq!(updated.body["audio_autoplay"], false);
    assert_eq!(updated.body["show_romanization"], false);

    let fetched = call(&h.state, "GET", "/api/v1/me/profile", None, Some(&access_a)).await;
    assert_eq!(fetched.body, updated.body);

    let wrong_current = call(
        &h.state,
        "POST",
        "/api/v1/me/password",
        Some(json!({
            "current_password": "definitely wrong password",
            "new_password": NEW_PASSWORD,
        })),
        Some(&access_a),
    )
    .await;
    assert_eq!(wrong_current.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(wrong_current.body["errors"]["current_password"].is_array());

    let changed = call(
        &h.state,
        "POST",
        "/api/v1/me/password",
        Some(json!({
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
        })),
        Some(&access_a),
    )
    .await;
    assert_eq!(changed.status, StatusCode::NO_CONTENT, "{}", changed.body);

    // The session that performed the change keeps working; others die.
    let still_me = call(&h.state, "GET", "/api/v1/auth/me", None, Some(&access_a)).await;
    assert_eq!(still_me.status, StatusCode::OK);
    let other_me = call(&h.state, "GET", "/api/v1/auth/me", None, Some(&access_b)).await;
    assert_eq!(other_me.status, StatusCode::UNAUTHORIZED);
    let other_refresh = call(
        &h.state,
        "POST",
        "/api/v1/auth/refresh",
        Some(json!({"refresh_token": refresh_b})),
        None,
    )
    .await;
    assert_eq!(other_refresh.status, StatusCode::UNAUTHORIZED);
    let own_refresh = call(
        &h.state,
        "POST",
        "/api/v1/auth/refresh",
        Some(json!({"refresh_token": refresh_a})),
        None,
    )
    .await;
    assert_eq!(own_refresh.status, StatusCode::OK);

    let old_login = call(
        &h.state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": email, "password": PASSWORD})),
        None,
    )
    .await;
    assert_eq!(old_login.status, StatusCode::UNAUTHORIZED);
    login(&h, email, NEW_PASSWORD).await;
}

#[tokio::test]
async fn registration_without_a_configured_email_sender_is_503() {
    let _guard = lock().await;
    let Some(_h) = harness(0).await else {
        return;
    };
    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let database = Database::connect(&url, 2).await.unwrap();
    let pool = database.pool().clone();
    let mut config = Config::for_tests();
    config.database_url = Some(url);
    let auth = AuthDeps {
        users: Arc::new(PgUserRepository::new(pool.clone())),
        hasher: Arc::new(hasher()),
        sessions: Arc::new(PgSessionStore::new(pool, SessionTtl::default())),
        clock: Arc::new(SystemClock),
        email: Arc::new(lingua_infrastructure::UnconfiguredEmailSender),
        rate_limiter: None,
        web_app_url: config.web_app_url.clone(),
        policy: auth_policy(&config),
    };
    let state = AppState::with_auth_deps(config, auth);
    let reply = call(
        &state,
        "POST",
        "/api/v1/auth/register",
        Some(json!({"email": "no-mail@example.com", "password": PASSWORD, "display_name": "No Mail"})),
        None,
    )
    .await;
    assert_eq!(reply.status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(reply.body["code"], "service_unavailable");
}

fn lesson_two_answers(pairs: Value, tokens: Value) -> Value {
    json!({"answers": [
        {"exercise_id": "018f0000-0000-7000-8000-000000000704",
         "selected_option_id": "018f0000-0000-7000-8000-000000000807"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000705", "text": "namae"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000706",
         "selected_option_id": "018f0000-0000-7000-8000-000000000810"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000714", "pairs": pairs},
        {"exercise_id": "018f0000-0000-7000-8000-000000000715", "tokens": tokens}
    ]})
}

#[tokio::test]
async fn lesson_completion_seeds_review_cards_and_review_flow_works() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let session = login(&h, "demo@lingua.local", "lingua-demo-pass-2026").await;
    let token = session["access_token"].as_str().unwrap().to_owned();

    let enrolled = call(
        &h.state,
        "POST",
        &format!("/api/v1/courses/{COURSE_JA}/enroll"),
        None,
        Some(&token),
    )
    .await;
    assert_eq!(enrolled.status, StatusCode::OK, "{}", enrolled.body);

    // The lesson payload exposes tokens and pair columns but never the key.
    let lesson = call(
        &h.state,
        "GET",
        &format!("/api/v1/lessons/{LESSON_MEET}"),
        None,
        None,
    )
    .await;
    assert_eq!(lesson.status, StatusCode::OK, "{}", lesson.body);
    let raw = lesson.body.to_string();
    for forbidden in [
        "correct_order",
        "correct_tokens",
        "correct_pairs",
        "accepted_texts",
        "is_correct",
    ] {
        assert!(
            !raw.contains(forbidden),
            "grading key `{forbidden}` leaked: {raw}"
        );
    }
    let exercises = lesson.body["exercises"].as_array().unwrap();
    assert_eq!(exercises.len(), 5);
    let match_pairs = exercises
        .iter()
        .find(|ex| ex["id"] == "018f0000-0000-7000-8000-000000000714")
        .unwrap();
    assert_eq!(match_pairs["pairs_left"].as_array().unwrap().len(), 3);
    assert_eq!(match_pairs["pairs_right"].as_array().unwrap().len(), 3);
    let order_tokens = exercises
        .iter()
        .find(|ex| ex["id"] == "018f0000-0000-7000-8000-000000000715")
        .unwrap();
    assert_eq!(order_tokens["tokens"].as_array().unwrap().len(), 4);

    // First attempt: 3 choice/text correct (30), 2 of 3 pairs (6), token
    // order wrong (0) => 36/50 = 72%, which meets the 70% pass bar.
    let partial = call(
        &h.state,
        "POST",
        &format!("/api/v1/lessons/{LESSON_MEET}/attempts"),
        Some(lesson_two_answers(
            json!([
                {"left_id": "watashi", "right_id": "saya"},
                {"left_id": "namae", "right_id": "nama"},
                {"left_id": "gakusei", "right_id": "nama"}
            ]),
            json!(["wa", "watashi", "gakusei", "desu"]),
        )),
        Some(&token),
    )
    .await;
    assert_eq!(partial.status, StatusCode::OK, "{}", partial.body);
    assert_eq!(partial.body["points"], 36, "{}", partial.body);
    assert_eq!(partial.body["max_points"], 50);
    assert_eq!(partial.body["passed"], true);
    assert_eq!(partial.body["correct_count"], 3);
    // 3 correct + 10 completion + 0 perfect + 10 first completion = 23.
    assert_eq!(partial.body["xp_earned"], 23);
    let results = partial.body["exercises"].as_array().unwrap();
    let pair_result = results
        .iter()
        .find(|r| r["exercise_id"] == "018f0000-0000-7000-8000-000000000714")
        .unwrap();
    assert_eq!(pair_result["is_correct"], false);
    assert_eq!(pair_result["awarded_percent"], 66);
    assert_eq!(pair_result["feedback"], "partial");
    assert_eq!(pair_result["correct_pairs"].as_array().unwrap().len(), 3);
    let token_result = results
        .iter()
        .find(|r| r["exercise_id"] == "018f0000-0000-7000-8000-000000000715")
        .unwrap();
    assert_eq!(token_result["is_correct"], false);
    assert_eq!(
        token_result["correct_tokens"],
        json!(["watashi", "wa", "gakusei", "desu"])
    );
    let choice_result = results
        .iter()
        .find(|r| r["exercise_id"] == "018f0000-0000-7000-8000-000000000704")
        .unwrap();
    assert_eq!(
        choice_result["correct_option_id"],
        "018f0000-0000-7000-8000-000000000807"
    );

    // Passing the lesson created 3 vocabulary cards from its vocabulary_list.
    let summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(summary.status, StatusCode::OK, "{}", summary.body);
    assert_eq!(summary.body["due_count"], 3);
    assert_eq!(summary.body["total_cards"], 3);
    assert_eq!(summary.body["suspended_cards"], 0);
    assert_eq!(summary.body["reviewed_today"], 0);
    assert_eq!(summary.body["daily_limit"], 100);

    // Retrying the lesson (even perfectly) never duplicates cards.
    let perfect = call(
        &h.state,
        "POST",
        &format!("/api/v1/lessons/{LESSON_MEET}/attempts"),
        Some(lesson_two_answers(
            json!([
                {"left_id": "watashi", "right_id": "saya"},
                {"left_id": "namae", "right_id": "nama"},
                {"left_id": "gakusei", "right_id": "pelajar"}
            ]),
            json!(["watashi", "wa", "gakusei", "desu"]),
        )),
        Some(&token),
    )
    .await;
    assert_eq!(perfect.status, StatusCode::OK, "{}", perfect.body);
    assert_eq!(perfect.body["points"], 50);
    assert_eq!(perfect.body["passed"], true);
    assert_eq!(perfect.body["xp_earned"], 20);
    let summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(summary.body["total_cards"], 3);

    let page1 = call(
        &h.state,
        "GET",
        "/api/v1/review/due?page=1&page_size=2",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(page1.status, StatusCode::OK, "{}", page1.body);
    assert_eq!(page1.body["total"], 3);
    let cards = page1.body["items"].as_array().unwrap();
    assert_eq!(cards.len(), 2);
    assert!(cards[0]["term"].as_str().is_some_and(|t| !t.is_empty()));
    assert!(
        cards[0]["definition"]
            .as_str()
            .is_some_and(|d| !d.is_empty())
    );
    assert_eq!(cards[0]["text_direction"], "ltr");
    assert!(
        cards[0]["illustration_key"]
            .as_str()
            .is_some_and(|key| !key.is_empty())
    );
    let page2 = call(
        &h.state,
        "GET",
        "/api/v1/review/due?page=2&page_size=2",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(page2.body["items"].as_array().unwrap().len(), 1);

    let first_card = cards[0]["id"].as_str().unwrap().to_owned();
    let second_card = cards[1]["id"].as_str().unwrap().to_owned();

    let graded = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{first_card}/grade"),
        Some(json!({"grade": "good", "response_ms": 1200})),
        Some(&token),
    )
    .await;
    assert_eq!(graded.status, StatusCode::OK, "{}", graded.body);
    assert_eq!(graded.body["grade"], "good");
    assert_eq!(graded.body["interval_days"], 1);
    assert_eq!(graded.body["repetitions"], 1);
    assert_eq!(graded.body["lapses"], 0);
    assert_eq!(graded.body["reviewed_today"], 1);
    assert_eq!(graded.body["due_count"], 2);
    assert!((graded.body["ease_factor"].as_f64().unwrap() - 2.5).abs() < 0.001);

    // A card rescheduled to the future cannot be graded again immediately.
    let early = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{first_card}/grade"),
        Some(json!({"grade": "easy"})),
        Some(&token),
    )
    .await;
    assert_eq!(early.status, StatusCode::CONFLICT, "{}", early.body);

    // Suspend removes the card from the queue; grading a suspended card is 409.
    let suspended = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{second_card}/suspend"),
        None,
        Some(&token),
    )
    .await;
    assert_eq!(suspended.status, StatusCode::NO_CONTENT);
    let summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(summary.body["due_count"], 1);
    assert_eq!(summary.body["suspended_cards"], 1);
    let suspended_list = call(
        &h.state,
        "GET",
        "/api/v1/review/suspended",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(
        suspended_list.status,
        StatusCode::OK,
        "{}",
        suspended_list.body
    );
    assert_eq!(suspended_list.body["total"], 1);
    let suspended_items = suspended_list.body["items"].as_array().unwrap();
    assert_eq!(suspended_items.len(), 1);
    assert_eq!(suspended_items[0]["id"], second_card.as_str());
    let foreign_suspended = call(&h.state, "GET", "/api/v1/review/suspended", None, None).await;
    assert_eq!(foreign_suspended.status, StatusCode::UNAUTHORIZED);
    let blocked = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{second_card}/grade"),
        Some(json!({"grade": "good"})),
        Some(&token),
    )
    .await;
    assert_eq!(blocked.status, StatusCode::CONFLICT);
    let resumed = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{second_card}/resume"),
        None,
        Some(&token),
    )
    .await;
    assert_eq!(resumed.status, StatusCode::NO_CONTENT);
    let summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(summary.body["due_count"], 2);
    assert_eq!(summary.body["suspended_cards"], 0);
    let resumed_list = call(
        &h.state,
        "GET",
        "/api/v1/review/suspended",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(resumed_list.status, StatusCode::OK);
    assert_eq!(resumed_list.body["total"], 0);
    assert!(resumed_list.body["items"].as_array().unwrap().is_empty());

    // A lapse resets repetitions and increments lapses.
    let lapsed = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{second_card}/grade"),
        Some(json!({"grade": "again", "response_ms": 900})),
        Some(&token),
    )
    .await;
    assert_eq!(lapsed.status, StatusCode::OK, "{}", lapsed.body);
    assert_eq!(lapsed.body["lapses"], 1);
    assert_eq!(lapsed.body["repetitions"], 0);
    assert_eq!(lapsed.body["interval_days"], 1);
    assert_eq!(lapsed.body["reviewed_today"], 2);
    assert!((lapsed.body["ease_factor"].as_f64().unwrap() - 2.18).abs() < 0.001);

    // Daily cap: with a limit of 1, the queue empties after one review while
    // the summary still reports how many cards are due overall.
    let mut cap = json!({
        "display_name": "Demo Learner",
        "bio": null,
        "country_code": null,
        "birth_year": null,
        "timezone": "Asia/Jakarta",
        "daily_goal_minutes": 15,
        "new_cards_per_day": 20,
        "review_cards_per_day": 1,
        "ui_locale": "id",
        "theme": "system",
        "reduced_motion": false,
        "audio_autoplay": true,
        "show_romanization": true
    });
    let updated = call(
        &h.state,
        "PUT",
        "/api/v1/me/profile",
        Some(cap.clone()),
        Some(&token),
    )
    .await;
    assert_eq!(updated.status, StatusCode::OK, "{}", updated.body);
    let capped_due = call(&h.state, "GET", "/api/v1/review/due", None, Some(&token)).await;
    assert_eq!(capped_due.status, StatusCode::OK, "{}", capped_due.body);
    assert_eq!(capped_due.body["total"], 1);
    assert_eq!(capped_due.body["items"].as_array().unwrap().len(), 0);
    let capped_summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(&token),
    )
    .await;
    assert_eq!(capped_summary.body["reviewed_today"], 2);
    assert_eq!(capped_summary.body["daily_limit"], 1);

    cap["review_cards_per_day"] = json!(100);
    let _ = call(
        &h.state,
        "PUT",
        "/api/v1/me/profile",
        Some(cap),
        Some(&token),
    )
    .await;

    // Another user cannot see or grade these cards.
    register_and_verify(&h, "intruder@example.com", "Intruder").await;
    let other = login(&h, "intruder@example.com", PASSWORD).await;
    let other_token = other["access_token"].as_str().unwrap();
    let foreign = call(
        &h.state,
        "POST",
        &format!("/api/v1/review/{first_card}/grade"),
        Some(json!({"grade": "good"})),
        Some(other_token),
    )
    .await;
    assert_eq!(foreign.status, StatusCode::NOT_FOUND, "{}", foreign.body);
    let other_summary = call(
        &h.state,
        "GET",
        "/api/v1/review/summary",
        None,
        Some(other_token),
    )
    .await;
    assert_eq!(other_summary.body["total_cards"], 0);
}

#[tokio::test]
async fn cors_preflight_allows_profile_put() {
    let _guard = lock().await;
    let Some(h) = harness(0).await else {
        return;
    };
    let request = Request::builder()
        .method("OPTIONS")
        .uri("/api/v1/me/profile")
        .header("origin", "http://localhost:8080")
        .header("access-control-request-method", "PUT")
        .header(
            "access-control-request-headers",
            "content-type,authorization",
        )
        .body(Body::empty())
        .unwrap();
    let response = app(h.state.clone()).oneshot(request).await.unwrap();
    assert!(response.status().is_success());
    let methods = response
        .headers()
        .get("access-control-allow-methods")
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default();
    assert!(methods.contains("PUT"), "{methods}");
}
