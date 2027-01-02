//! Ports: the traits this layer needs from the outside world.
//!
//! Every trait is declared here, in the layer that *uses* it, so adapters
//! (infrastructure, HTTP) depend on application rather than the reverse.

use std::future::Future;
use std::pin::Pin;

use chrono::{DateTime, Utc};
use lingua_domain::identity::User;
use lingua_domain::value::Email;
use uuid::Uuid;

use crate::error::AppError;

/// A boxed future used by object-safe async ports.
pub type PortFuture<'a, T> = Pin<Box<dyn Future<Output = Result<T, AppError>> + Send + 'a>>;

/// Result of atomically consuming a single-use token.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TokenConsumeResult {
    /// The token was valid and is now consumed; owner id returned.
    Consumed(Uuid),
    /// The token exists, is unused, but its expiry has passed.
    Expired,
    /// No unused token matches, or it was already consumed.
    NotFound,
}

/// Persistence of user accounts.
pub trait UserRepository: Send + Sync {
    fn find_by_email(&self, email: &Email) -> PortFuture<'_, Option<User>>;

    fn find_by_id(&self, user_id: Uuid) -> PortFuture<'_, Option<User>>;

    /// Separate from [`UserRepository::find_by_email`] on purpose: the hash
    /// only leaves the database on the login path, never when a user object is
    /// loaded for display or authorization.
    fn password_hash(&self, user_id: Uuid) -> PortFuture<'_, Option<String>>;

    fn create(&self, user: &User, password_hash: &str, display_name: &str) -> PortFuture<'_, ()>;

    /// Persists mutable fields (status, lockout counters, verification).
    fn update(&self, user: &User) -> PortFuture<'_, ()>;

    /// Stores a single-use email verification token (hash only).
    fn create_verification_token(
        &self,
        user_id: Uuid,
        token_hash: &[u8],
        expires_at: DateTime<Utc>,
    ) -> PortFuture<'_, ()>;

    /// Atomically consumes an unexpired, unused token and returns its user.
    fn consume_verification_token(
        &self,
        token_hash: &[u8],
        now: DateTime<Utc>,
    ) -> PortFuture<'_, TokenConsumeResult>;

    /// Display name from `user_profiles`, if a profile row exists.
    fn display_name(&self, user_id: Uuid) -> PortFuture<'_, Option<String>>;

    /// Stores a single-use password reset token (hash only).
    fn create_password_reset_token(
        &self,
        user_id: Uuid,
        token_hash: &[u8],
        expires_at: DateTime<Utc>,
    ) -> PortFuture<'_, ()>;

    /// Atomically consumes an unexpired, unused password reset token.
    fn consume_password_reset_token(
        &self,
        token_hash: &[u8],
        now: DateTime<Utc>,
    ) -> PortFuture<'_, TokenConsumeResult>;

    /// Persists a new password hash and clears any lockout state.
    fn update_password_hash(&self, user_id: Uuid, password_hash: &str) -> PortFuture<'_, ()>;
}

/// Password hashing and verification.
///
/// Implementations must run the expensive KDF off the async runtime
/// (`spawn_blocking`), which is why the methods are async.
pub trait PasswordHasher: Send + Sync {
    fn hash(&self, password: &str) -> PortFuture<'_, String>;

    fn verify(&self, password: &str, hash: &str) -> PortFuture<'_, bool>;
}

/// An authenticated server-side session (web cookie flow, mobile refresh).
#[derive(Debug, Clone)]
pub struct IssuedSession {
    pub session_id: Uuid,
    pub user_id: Uuid,
    pub access_token: String,
    pub refresh_token: String,
    pub access_expires_at: DateTime<Utc>,
    pub refresh_expires_at: DateTime<Utc>,
}

/// Issues, rotates and revokes sessions. Implementations store only hashes.
pub trait SessionStore: Send + Sync {
    fn issue(
        &self,
        user_id: Uuid,
        device_label: Option<&str>,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, IssuedSession>;

    /// Atomically consumes a refresh token and returns the rotated pair.
    /// Presenting an already-used token must revoke the whole family.
    fn rotate(&self, refresh_token: &str, now: DateTime<Utc>) -> PortFuture<'_, IssuedSession>;

    /// Resolves the live session owning an access token, so a logout request
    /// can revoke exactly that session and nothing else.
    fn session_id_for_access_token(&self, access_token: &str) -> PortFuture<'_, Option<Uuid>>;

    /// Resolves the live session owning a refresh token (logout path).
    fn session_id_for_refresh_token(&self, refresh_token: &str) -> PortFuture<'_, Option<Uuid>>;

    /// The user behind a still-valid session.
    fn user_id_for_session(&self, session_id: Uuid) -> PortFuture<'_, Option<Uuid>>;

    fn revoke(
        &self,
        session_id: Uuid,
        reason: &'static str,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, ()>;

    /// Revokes every live session of a user, optionally keeping one session
    /// (the caller's own) alive, e.g. when changing a password.
    fn revoke_user_sessions(
        &self,
        user_id: Uuid,
        except_session_id: Option<Uuid>,
        reason: &'static str,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, ()>;
}

/// Fixed-window rate limiter. Implementations may be process-local or shared;
/// callers only care whether the request is allowed and when to retry.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RateLimitOutcome {
    pub allowed: bool,
    pub retry_after_seconds: i64,
}

pub trait RateLimiter: Send + Sync {
    fn consume(
        &self,
        key: &str,
        limit: u32,
        window_seconds: i64,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, RateLimitOutcome>;
}

/// Editable account profile and learner preferences.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProfileRow {
    pub user_id: Uuid,
    pub email: String,
    pub status: String,
    pub display_name: String,
    pub bio: Option<String>,
    pub country_code: Option<String>,
    pub birth_year: Option<i32>,
    pub timezone: String,
    pub daily_goal_minutes: u16,
    pub new_cards_per_day: u16,
    pub review_cards_per_day: u16,
    pub ui_locale: String,
    pub theme: String,
    pub reduced_motion: bool,
    pub audio_autoplay: bool,
    pub show_romanization: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProfileUpdate {
    pub display_name: String,
    pub bio: Option<String>,
    pub country_code: Option<String>,
    pub birth_year: Option<i32>,
    pub timezone: String,
    pub daily_goal_minutes: u16,
    pub new_cards_per_day: u16,
    pub review_cards_per_day: u16,
    pub ui_locale: String,
    pub theme: String,
    pub reduced_motion: bool,
    pub audio_autoplay: bool,
    pub show_romanization: bool,
}

pub trait ProfileRepository: Send + Sync {
    fn get(&self, user_id: Uuid) -> PortFuture<'_, Option<ProfileRow>>;

    fn update(&self, user_id: Uuid, update: ProfileUpdate) -> PortFuture<'_, Option<ProfileRow>>;
}

/// Outbound transactional email.
///
/// `is_configured` exists so callers can report "email is not configured"
/// instead of claiming a message was sent.
pub trait EmailSender: Send + Sync {
    fn is_configured(&self) -> bool;

    fn send(&self, message: EmailMessage) -> PortFuture<'_, ()>;
}

#[derive(Debug, Clone)]
pub struct EmailMessage {
    pub to: String,
    pub subject: String,
    pub text_body: String,
    pub html_body: Option<String>,
}

// ── Catalog & learning rows ──────────────────────────────────────────────────
//
// These are persistence-shaped records, not API DTOs: the HTTP layer maps them
// so a database column rename never silently changes the public contract.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LanguageRow {
    pub id: Uuid,
    pub code: String,
    pub name_en: String,
    pub name_native: String,
    pub text_direction: String,
    pub sort_order: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CourseRow {
    pub id: Uuid,
    pub language_id: Uuid,
    pub slug: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub description: Option<String>,
    pub estimated_minutes: Option<u32>,
    pub lesson_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnitRow {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LessonRow {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub estimated_minutes: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VocabularyItemRow {
    pub id: Uuid,
    pub term: String,
    pub reading: Option<String>,
    pub romanization: Option<String>,
    pub part_of_speech: Option<String>,
    pub definition: String,
    pub definition_locale: String,
    pub example_sentence: Option<String>,
    pub example_translation: Option<String>,
    pub illustration_key: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BlockRow {
    pub block_type: String,
    pub text: Option<String>,
    pub illustration_key: Option<String>,
    /// Resolved vocabulary entries in the order listed by `entry_ids`.
    pub vocabulary: Vec<VocabularyItemRow>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExerciseOptionRow {
    pub id: Uuid,
    pub label: String,
    pub sort_order: i32,
}

/// A token card shown to the learner for `order_tokens`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TokenItemRow {
    pub id: String,
    pub label: String,
}

/// One option/glyph of a `match_pairs` exercise (left or right column).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PairItemRow {
    pub id: String,
    pub label: String,
}

/// One exercise plus the server-only grading key. `correct_option`,
/// `accepted_texts`, `correct_tokens` and `correct_pairs` must never be
/// serialized to a client before grading.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExerciseRow {
    pub id: Uuid,
    pub exercise_type: String,
    pub prompt: String,
    pub points: u16,
    pub options: Vec<ExerciseOptionRow>,
    pub correct_option: Option<Uuid>,
    pub accepted_texts: Vec<String>,
    pub tokens: Vec<TokenItemRow>,
    pub pairs_left: Vec<PairItemRow>,
    pub pairs_right: Vec<PairItemRow>,
    pub correct_tokens: Vec<String>,
    pub correct_pairs: Vec<(String, String)>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LessonContentRow {
    pub lesson_id: Uuid,
    pub course_id: Uuid,
    pub title: String,
    pub summary: Option<String>,
    pub estimated_minutes: u16,
    pub language_code: String,
    pub text_direction: String,
    pub version_id: Uuid,
    pub blocks: Vec<BlockRow>,
    pub exercises: Vec<ExerciseRow>,
    /// Vocabulary entries referenced by `vocabulary_list` blocks; seeds
    /// review cards when the lesson is completed.
    pub vocabulary_entry_ids: Vec<Uuid>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EnrollmentRow {
    pub id: Uuid,
    pub course_id: Uuid,
    pub course_title: String,
    pub course_slug: String,
    pub language_code: String,
    pub status: String,
    pub completed_lessons: u32,
    pub total_lessons: u32,
    pub progress_basis_points: u32,
    pub last_activity_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UserStatsRow {
    pub total_xp: i64,
    pub level: u32,
    pub xp_today: i64,
    pub streak: lingua_domain::gamification::Streak,
}

/// One answer as submitted by the client before grading.
#[derive(Debug, Clone)]
pub struct AnswerSubmission {
    pub exercise_id: Uuid,
    pub selected_option_id: Option<Uuid>,
    pub text: Option<String>,
    pub tokens: Vec<String>,
    pub pairs: Vec<(String, String)>,
}

/// One graded answer, ready to persist.
#[derive(Debug, Clone)]
pub struct AnswerWrite {
    pub exercise_id: Uuid,
    pub answer: serde_json::Value,
    pub is_correct: bool,
    pub awarded_points: i64,
    pub awarded_percent: u8,
}

#[derive(Debug, Clone)]
pub struct XpEntryWrite {
    pub id: Uuid,
    pub amount: i64,
    /// One of `xp_transactions.reason`.
    pub reason: &'static str,
    /// One of `xp_transactions.source_type`.
    pub source_type: &'static str,
    pub source_id: Uuid,
    pub idempotency_key: String,
}

/// Everything one submitted attempt writes, committed in a single transaction.
#[derive(Debug, Clone)]
pub struct SubmissionWrite {
    pub attempt_id: Uuid,
    pub user_id: Uuid,
    pub lesson_id: Uuid,
    pub lesson_version_id: Uuid,
    pub enrollment_id: Option<Uuid>,
    pub points: u32,
    pub max_points: u32,
    pub score_basis_points: u32,
    pub answers: Vec<AnswerWrite>,
    /// Set only when the attempt passed.
    pub completion: Option<CompletionWrite>,
    pub xp: Vec<XpEntryWrite>,
    /// Streak after this activity, computed by the application layer.
    pub streak: lingua_domain::gamification::Streak,
    pub activity_date: chrono::NaiveDate,
    pub activity_xp: i64,
    pub exercises_answered: u32,
    /// XP needed per level; used to derive the stored level in the same write.
    pub level_xp_step: i64,
    /// Vocabulary entries from a passed lesson that seed review cards.
    pub vocabulary_entry_ids: Vec<Uuid>,
}

#[derive(Debug, Clone)]
pub struct CompletionWrite {
    pub id: Uuid,
    pub is_first_completion: bool,
}

/// Catalog reads and progress writes for the learning slice.
pub trait LearningRepository: Send + Sync {
    fn list_languages(&self) -> PortFuture<'_, Vec<LanguageRow>>;

    fn list_courses(&self, language_id: Option<Uuid>) -> PortFuture<'_, Vec<CourseRow>>;

    fn course(&self, course_id: Uuid) -> PortFuture<'_, Option<CourseRow>>;

    /// Units with their published lessons, ordered for display.
    fn course_outline(&self, course_id: Uuid) -> PortFuture<'_, Vec<(UnitRow, Vec<LessonRow>)>>;

    fn lesson_content(&self, lesson_id: Uuid) -> PortFuture<'_, Option<LessonContentRow>>;

    /// Idempotent: enrolling twice returns the existing enrollment.
    fn enroll(
        &self,
        user_id: Uuid,
        course_id: Uuid,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, Option<EnrollmentRow>>;

    fn enrollments(&self, user_id: Uuid) -> PortFuture<'_, Vec<EnrollmentRow>>;

    fn completed_lesson_ids(&self, user_id: Uuid, course_id: Uuid) -> PortFuture<'_, Vec<Uuid>>;

    fn has_completed_lesson(&self, user_id: Uuid, lesson_id: Uuid) -> PortFuture<'_, bool>;

    /// Aggregate totals, streak and XP earned since `day_start`.
    fn user_stats(&self, user_id: Uuid, day_start: DateTime<Utc>) -> PortFuture<'_, UserStatsRow>;

    fn save_submission(&self, submission: SubmissionWrite) -> PortFuture<'_, ()>;

    /// IANA timezone from `user_preferences`, falling back to `UTC`.
    fn user_timezone(&self, user_id: Uuid) -> PortFuture<'_, String>;
}

// ── Vocabulary & review rows ────────────────────────────────────────────────

#[derive(Debug, Clone, PartialEq)]
pub struct DueCardRow {
    pub card_id: Uuid,
    pub vocabulary_entry_id: Uuid,
    pub term: String,
    pub reading: Option<String>,
    pub romanization: Option<String>,
    pub part_of_speech: Option<String>,
    pub definition: String,
    pub definition_locale: String,
    pub example_sentence: Option<String>,
    pub example_translation: Option<String>,
    pub language_code: String,
    pub language_name: Option<String>,
    pub text_direction: String,
    pub illustration_key: Option<String>,
    pub ease_factor: f64,
    pub interval_days: u32,
    pub repetitions: u32,
    pub lapses: u32,
    pub due_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ReviewSummaryRow {
    pub due_count: u32,
    pub total_cards: u32,
    pub suspended_cards: u32,
    pub reviewed_today: u32,
    pub daily_limit: u32,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ReviewCardStateRow {
    pub card_id: Uuid,
    pub user_id: Uuid,
    pub ease_factor: f64,
    pub interval_days: u32,
    pub repetitions: u32,
    pub lapses: u32,
    pub due_at: DateTime<Utc>,
    pub last_reviewed_at: Option<DateTime<Utc>>,
    pub suspended_at: Option<DateTime<Utc>>,
}

/// Result of applying one SM-2 grade to a card.
#[derive(Debug, Clone)]
pub struct ReviewGradeWrite {
    pub card_id: Uuid,
    pub user_id: Uuid,
    pub grade: u8,
    pub reviewed_at: DateTime<Utc>,
    pub response_ms: Option<u32>,
    pub interval_before_days: u32,
    pub interval_after_days: u32,
    pub ease_before: f64,
    pub ease_after: f64,
    pub repetitions_after: u32,
    pub lapses_after: u32,
    pub due_at: DateTime<Utc>,
    pub activity_date: chrono::NaiveDate,
}

pub trait ReviewRepository: Send + Sync {
    fn summary(
        &self,
        user_id: Uuid,
        now: DateTime<Utc>,
        day_start: DateTime<Utc>,
    ) -> PortFuture<'_, ReviewSummaryRow>;

    fn due_cards(
        &self,
        user_id: Uuid,
        now: DateTime<Utc>,
        limit: i64,
        offset: i64,
    ) -> PortFuture<'_, Vec<DueCardRow>>;

    /// Suspended cards, newest suspension first, so learners can resume them.
    fn suspended_cards(
        &self,
        user_id: Uuid,
        limit: i64,
        offset: i64,
    ) -> PortFuture<'_, Vec<DueCardRow>>;

    fn due_count(&self, user_id: Uuid, now: DateTime<Utc>) -> PortFuture<'_, u32>;

    fn card_state(
        &self,
        card_id: Uuid,
        user_id: Uuid,
    ) -> PortFuture<'_, Option<ReviewCardStateRow>>;

    fn save_grade(&self, write: ReviewGradeWrite) -> PortFuture<'_, ()>;

    /// Suspends or resumes a card; returns whether the card exists.
    fn set_suspended(
        &self,
        card_id: Uuid,
        user_id: Uuid,
        suspended: bool,
        now: DateTime<Utc>,
    ) -> PortFuture<'_, bool>;

    fn user_timezone(&self, user_id: Uuid) -> PortFuture<'_, String>;
}

/// Unit of work for multi-aggregate writes that must commit together.
///
/// The concrete transaction type stays in the adapter; application code only
/// sees a closure it can run atomic work in.
pub trait TransactionRunner: Send + Sync {
    fn run<'a, F, T>(&'a self, work: F) -> PortFuture<'a, T>
    where
        F: FnOnce() -> PortFuture<'a, T> + Send + 'a,
        T: Send + 'a;
}
