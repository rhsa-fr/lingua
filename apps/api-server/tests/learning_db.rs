//! Catalog and lesson progress against a real PostgreSQL database.
//!
//! Runs only when `TEST_DATABASE_URL` is set, so a machine without a database
//! still passes. When the variable is set, connection, migration and seed
//! failures panic instead of silently turning the suite green.
//! Tests share one database, so they take a process-wide lock.

use std::sync::{Arc, OnceLock};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use lingua_app::{AppState, Config, app};
use lingua_application::learning::LearningPolicy;
use lingua_infrastructure::hasher::SystemClock;
use lingua_infrastructure::session_store::SessionTtl;
use lingua_infrastructure::{
    Argon2PasswordHasher, Database, PgLearningRepository, PgSessionStore, PgUserRepository,
};
use serde_json::{Value, json};
use sqlx::postgres::PgPool;
use tokio::sync::{Mutex, MutexGuard};
use tower::ServiceExt as _;

async fn lock() -> MutexGuard<'static, ()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(())).lock().await
}

const COURSE_JA: &str = "018f0000-0000-7000-8000-000000000201";
const COURSE_KO: &str = "018f0000-0000-7000-8000-000000000202";
const COURSE_AR: &str = "018f0000-0000-7000-8000-000000000203";
const LESSON_SALAM: &str = "018f0000-0000-7000-8000-000000000401";
const LESSON_SALAM_ARAB: &str = "018f0000-0000-7000-8000-000000000408";

async fn test_state() -> Option<(AppState, PgPool)> {
    let url = std::env::var("TEST_DATABASE_URL").ok()?;
    let database = Database::connect(&url, 4).await.unwrap_or_else(|error| {
        panic!("TEST_DATABASE_URL is set but connection failed: {error:?}")
    });
    database
        .migrate()
        .await
        .unwrap_or_else(|error| panic!("database migrations failed: {error:?}"));
    let pool = database.pool().clone();
    sqlx::query(
        "TRUNCATE users, languages, media_assets, learning_paths, courses, units, lessons, \
         lesson_versions, lesson_blocks, exercises, exercise_options, user_learning_languages, \
         course_enrollments, lesson_attempts, exercise_attempts, lesson_completions, \
         xp_transactions, user_xp_totals, user_streaks, user_activity_logs CASCADE",
    )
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
    let hasher = Argon2PasswordHasher::new(lingua_authentication::Argon2Config {
        memory_kib: 8 * 1024,
        iterations: 1,
        parallelism: 1,
    });
    let clock = Arc::new(SystemClock);
    let state = AppState::with_auth(
        config,
        Arc::new(PgUserRepository::new(pool.clone())),
        Arc::new(hasher),
        Arc::new(PgSessionStore::new(pool.clone(), SessionTtl::default())),
        clock.clone(),
    )
    .with_learning(
        Arc::new(PgLearningRepository::new(pool.clone())),
        clock,
        LearningPolicy::default(),
    );
    Some((state, pool))
}

async fn request(
    state: &AppState,
    method: &str,
    uri: &str,
    body: Option<Value>,
    bearer: Option<&str>,
) -> (StatusCode, String) {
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
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    (status, String::from_utf8_lossy(&bytes).to_string())
}

async fn demo_token(state: &AppState) -> String {
    let (status, body) = request(
        state,
        "POST",
        "/api/v1/auth/login",
        Some(json!({"email": "demo@lingua.local", "password": "lingua-demo-pass-2026"})),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let value: Value = serde_json::from_str(&body).unwrap();
    value["access_token"].as_str().unwrap().to_owned()
}

fn correct_answers() -> Value {
    json!({"answers": [
        {"exercise_id": "018f0000-0000-7000-8000-000000000701",
         "selected_option_id": "018f0000-0000-7000-8000-000000000801"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000702", "text": "arigatou"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000703",
         "selected_option_id": "018f0000-0000-7000-8000-000000000804"}
    ]})
}

#[tokio::test]
async fn catalog_is_public_and_never_exposes_answer_keys() {
    let _guard = lock().await;
    let Some((state, _pool)) = test_state().await else {
        return;
    };

    let (status, body) = request(&state, "GET", "/api/v1/languages", None, None).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let languages: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(languages["total"], 3);
    let items = languages["items"].as_array().unwrap();
    let arabic = items
        .iter()
        .find(|language| language["code"] == "ar")
        .expect("Arabic language seeded");
    assert_eq!(arabic["text_direction"], "rtl");
    assert_eq!(arabic["name_native"], "العربية");

    let (status, body) = request(
        &state,
        "GET",
        &format!("/api/v1/courses/{COURSE_JA}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let course: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(course["units"].as_array().unwrap().len(), 2);
    assert_eq!(course["course"]["enrolled"], false);

    let (status, body) = request(
        &state,
        "GET",
        &format!("/api/v1/lessons/{LESSON_SALAM}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(!body.contains("is_correct"), "answer keys leaked: {body}");
    assert!(!body.contains("correct_option"));
    let lesson: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(lesson["language_code"], "ja");
    assert_eq!(lesson["text_direction"], "ltr");
    assert_eq!(lesson["exercises"].as_array().unwrap().len(), 3);
}

#[tokio::test]
async fn arabic_course_exposes_rtl_and_structured_vocabulary() {
    let _guard = lock().await;
    let Some((state, _pool)) = test_state().await else {
        return;
    };

    let (status, body) = request(
        &state,
        "GET",
        &format!("/api/v1/courses/{COURSE_AR}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let course: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(course["units"].as_array().unwrap().len(), 2);
    assert_eq!(course["course"]["lesson_count"], 4);
    assert_eq!(course["course"]["slug"], "arabic-a1");

    let (status, body) = request(
        &state,
        "GET",
        &format!("/api/v1/courses/{COURSE_KO}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let korean: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(korean["units"].as_array().unwrap().len(), 2);
    assert_eq!(korean["course"]["lesson_count"], 4);

    let (status, body) = request(
        &state,
        "GET",
        &format!("/api/v1/lessons/{LESSON_SALAM_ARAB}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(!body.contains("is_correct"), "answer keys leaked: {body}");
    let lesson: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(lesson["language_code"], "ar");
    assert_eq!(lesson["text_direction"], "rtl");
    assert_eq!(lesson["exercises"].as_array().unwrap().len(), 3);

    let blocks = lesson["blocks"].as_array().unwrap();
    let text_block = blocks
        .iter()
        .find(|block| block["block_type"] == "text")
        .expect("text block");
    assert_eq!(text_block["illustration_key"], "salam");

    let vocabulary_block = blocks
        .iter()
        .find(|block| block["block_type"] == "vocabulary_list")
        .expect("vocabulary block");
    assert_eq!(vocabulary_block["illustration_key"], "salam");
    let vocabulary = vocabulary_block["vocabulary"].as_array().unwrap();
    assert_eq!(vocabulary.len(), 5);
    assert_eq!(vocabulary[0]["term"], "السلام عليكم");
    assert_eq!(vocabulary[0]["illustration_key"], "salam");
    assert!(
        vocabulary
            .iter()
            .all(|item| item["illustration_key"].is_string())
    );

    // Existing seed blocks also resolve structured vocabulary cards even when
    // the block itself predates the illustration metadata.
    let (status, body) = request(
        &state,
        "GET",
        "/api/v1/lessons/018f0000-0000-7000-8000-000000000402",
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let japanese: Value = serde_json::from_str(&body).unwrap();
    let blocks = japanese["blocks"].as_array().unwrap();
    let vocabulary_block = blocks
        .iter()
        .find(|block| block["block_type"] == "vocabulary_list")
        .expect("Japanese vocabulary block");
    let vocabulary = vocabulary_block["vocabulary"].as_array().unwrap();
    assert_eq!(vocabulary.len(), 3);
    assert_eq!(vocabulary[0]["term"], "私");
    assert_eq!(vocabulary[0]["illustration_key"], "self-intro");
}

#[tokio::test]
async fn enrolling_and_submitting_earns_xp_once() {
    let _guard = lock().await;
    let Some((state, _pool)) = test_state().await else {
        return;
    };
    let token = demo_token(&state).await;

    let (status, body) = request(
        &state,
        "POST",
        &format!("/api/v1/courses/{COURSE_JA}/enroll"),
        None,
        Some(&token),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let enrollment: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(enrollment["status"], "active");
    assert_eq!(enrollment["total_lessons"], 3);

    // Enrolling twice returns the same enrollment instead of a conflict.
    let (status, body) = request(
        &state,
        "POST",
        &format!("/api/v1/courses/{COURSE_JA}/enroll"),
        None,
        Some(&token),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let again: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(again["id"], enrollment["id"]);

    let (status, body) = request(
        &state,
        "POST",
        &format!("/api/v1/lessons/{LESSON_SALAM}/attempts"),
        Some(correct_answers()),
        Some(&token),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let result: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(result["points"], 30);
    assert_eq!(result["max_points"], 30);
    assert_eq!(result["passed"], true);
    // 3 correct + 10 completion + 5 perfect + 10 first completion = 28.
    assert_eq!(result["xp_earned"], 28);
    assert_eq!(result["current_streak_days"], 1);

    // A failing retry never pays the first-completion bonus again.
    let wrong = json!({"answers": [
        {"exercise_id": "018f0000-0000-7000-8000-000000000701",
         "selected_option_id": "018f0000-0000-7000-8000-000000000802"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000702", "text": "salah"},
        {"exercise_id": "018f0000-0000-7000-8000-000000000703",
         "selected_option_id": "018f0000-0000-7000-8000-000000000806"}
    ]});
    let (status, body) = request(
        &state,
        "POST",
        &format!("/api/v1/lessons/{LESSON_SALAM}/attempts"),
        Some(wrong),
        Some(&token),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let retry: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(retry["passed"], false);
    assert_eq!(retry["xp_earned"], 0);

    let (status, body) = request(&state, "GET", "/api/v1/me/progress", None, Some(&token)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let progress: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(progress["total_xp"], 28);
    assert_eq!(progress["enrollments"][0]["completed_lessons"], 1);
    assert_eq!(progress["enrollments"][0]["total_lessons"], 3);
}

#[tokio::test]
async fn submitting_without_enrollment_is_a_conflict() {
    let _guard = lock().await;
    let Some((state, pool)) = test_state().await else {
        return;
    };
    let token = demo_token(&state).await;

    // Remove the demo enrollment the seed does not create, then make sure the
    // use case refuses rather than silently enrolling.
    sqlx::query("DELETE FROM course_enrollments")
        .execute(&pool)
        .await
        .unwrap();

    let (status, body) = request(
        &state,
        "POST",
        &format!("/api/v1/lessons/{LESSON_SALAM}/attempts"),
        Some(correct_answers()),
        Some(&token),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
}
