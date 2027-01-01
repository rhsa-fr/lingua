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
    ) -> PortFuture<'_, Option<Uuid>>;

    /// Display name from `user_profiles`, if a profile row exists.
    fn display_name(&self, user_id: Uuid) -> PortFuture<'_, Option<String>>;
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
pub struct BlockRow {
    pub block_type: String,
    pub text: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExerciseOptionRow {
    pub id: Uuid,
    pub label: String,
    pub sort_order: i32,
}

/// One exercise plus the server-only grading key. `correct_option` and
/// `accepted_texts` must never be serialized to a client.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExerciseRow {
    pub id: Uuid,
    pub exercise_type: String,
    pub prompt: String,
    pub points: u16,
    pub options: Vec<ExerciseOptionRow>,
    pub correct_option: Option<Uuid>,
    pub accepted_texts: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LessonContentRow {
    pub lesson_id: Uuid,
    pub course_id: Uuid,
    pub title: String,
    pub summary: Option<String>,
    pub estimated_minutes: u16,
    pub version_id: Uuid,
    pub blocks: Vec<BlockRow>,
    pub exercises: Vec<ExerciseRow>,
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
