//! Shared API contracts: request/response DTOs and their OpenAPI schemas.
//!
//! Both the Axum server and every client compile against these types, so a
//! breaking field change fails at build time instead of at runtime on a user's
//! device. No DTO here may carry a secret, a password hash or a correct answer.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use uuid::Uuid;

/// RFC 9457-style problem details, the only error body the API emits.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct ProblemDetails {
    /// Stable, non-sensitive error code, e.g. `validation_failed`.
    pub code: String,
    pub title: String,
    pub status: u16,
    pub detail: String,
    /// Per-field messages for 422 responses.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub errors: Option<std::collections::BTreeMap<String, Vec<String>>>,
    /// Correlation id matching the server log lines for this request.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub request_id: Option<String>,
}

impl ProblemDetails {
    #[must_use]
    pub fn new(code: &str, title: &str, status: u16, detail: &str) -> Self {
        Self {
            code: code.to_owned(),
            title: title.to_owned(),
            status,
            detail: detail.to_owned(),
            errors: None,
            request_id: None,
        }
    }

    /// Shape used for every unexpected 500: nothing internal is echoed.
    #[must_use]
    pub fn internal() -> Self {
        Self::new(
            "internal_error",
            "Internal Server Error",
            500,
            "An unexpected error occurred. Retry later or contact support with the request id.",
        )
    }
}

/// Pagination envelope shared by every list endpoint.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct Page<T> {
    pub items: Vec<T>,
    pub page: u32,
    pub page_size: u32,
    pub total: u64,
}

impl<T> Page<T> {
    #[must_use]
    pub fn total_pages(&self) -> u64 {
        if self.page_size == 0 {
            return 0;
        }
        self.total.div_ceil(u64::from(self.page_size))
    }
}

/// Query parameters accepted by every paginated endpoint.
#[derive(Debug, Clone, Deserialize, ToSchema, PartialEq, Eq)]
pub struct PageQuery {
    #[serde(default = "default_page")]
    pub page: u32,
    #[serde(default = "default_page_size")]
    pub page_size: u32,
}

fn default_page() -> u32 {
    1
}

fn default_page_size() -> u32 {
    20
}

impl Default for PageQuery {
    fn default() -> Self {
        Self {
            page: 1,
            page_size: 20,
        }
    }
}

impl PageQuery {
    /// Maximum page size the API will serve, regardless of what a client asks.
    pub const MAX_PAGE_SIZE: u32 = 100;

    /// Validates and returns `(limit, offset)` for the repository.
    pub fn limit_offset(&self) -> Result<(i64, i64), &'static str> {
        if self.page == 0 {
            return Err("page must be at least 1");
        }
        if self.page_size == 0 || self.page_size > Self::MAX_PAGE_SIZE {
            return Err("page_size must be between 1 and 100");
        }
        let limit = i64::from(self.page_size);
        let offset = i64::from(self.page - 1) * limit;
        Ok((limit, offset))
    }
}

// ── Auth DTOs ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct RegisterRequest {
    pub email: String,
    pub password: String,
    pub display_name: String,
}

/// Minimal, safe view of the current user.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct UserView {
    pub id: Uuid,
    pub email: String,
    pub display_name: String,
    pub status: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
    /// Shown in the session list so a user can revoke one device.
    #[serde(default)]
    pub device_label: Option<String>,
}

/// Token pair returned to native clients. The web client receives the same
/// values as HttpOnly cookies instead of a body.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct TokenPair {
    pub access_token: String,
    pub refresh_token: String,
    pub access_expires_at: DateTime<Utc>,
    pub refresh_expires_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct RefreshRequest {
    pub refresh_token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct VerifyEmailRequest {
    /// Plaintext token from the verification email; stored only as SHA-256.
    pub token: String,
}

// ── Catalog DTOs ─────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct LanguageView {
    pub id: Uuid,
    pub code: String,
    pub name_en: String,
    pub name_native: String,
    /// `ltr` or `rtl`; the learner UI sets `dir` from this.
    pub text_direction: String,
    pub sort_order: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct CourseView {
    pub id: Uuid,
    pub language_id: Uuid,
    pub slug: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub description: Option<String>,
    pub estimated_minutes: Option<u32>,
    pub lesson_count: u32,
    /// Only meaningful when the request carries a valid bearer token.
    pub enrolled: bool,
    pub completed_lessons: u32,
    pub progress_basis_points: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct LessonSummaryView {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub estimated_minutes: u16,
    pub completed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct UnitView {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub lessons: Vec<LessonSummaryView>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct CourseDetailView {
    pub course: CourseView,
    pub units: Vec<UnitView>,
}

// ── Lesson & attempt DTOs ────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct LessonBlockView {
    pub block_type: String,
    /// Plain text extracted from the block payload; `None` for media blocks.
    pub text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct ExerciseOptionView {
    pub id: Uuid,
    pub label: String,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct ExerciseView {
    pub id: Uuid,
    pub exercise_type: String,
    pub prompt: String,
    pub points: u16,
    /// Correctness flags are stripped here by construction.
    pub options: Vec<ExerciseOptionView>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct LessonView {
    pub id: Uuid,
    pub course_id: Uuid,
    pub title: String,
    pub summary: Option<String>,
    pub estimated_minutes: u16,
    pub blocks: Vec<LessonBlockView>,
    pub exercises: Vec<ExerciseView>,
}

/// One answer in a submitted attempt. Exactly one of the two fields is used:
/// `selected_option_id` for choice exercises, `text` for typed answers.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct AnswerInput {
    pub exercise_id: Uuid,
    #[serde(default)]
    pub selected_option_id: Option<Uuid>,
    #[serde(default)]
    pub text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct SubmitAttemptRequest {
    pub answers: Vec<AnswerInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct ExerciseResultView {
    pub exercise_id: Uuid,
    pub is_correct: bool,
    /// Fraction of the item's points earned, 0..=100.
    pub awarded_percent: u8,
    pub feedback: String,
    /// Revealed only after grading; `None` when the answer cannot be shown.
    pub correct_option_id: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct EnrollmentView {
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

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct AttemptResultView {
    pub attempt_id: Uuid,
    pub points: u32,
    pub max_points: u32,
    pub score_basis_points: u32,
    pub passed: bool,
    pub xp_earned: i64,
    pub correct_count: u32,
    pub total_exercises: u32,
    pub exercises: Vec<ExerciseResultView>,
    pub enrollment: Option<EnrollmentView>,
    pub total_xp: i64,
    pub level: u32,
    pub current_streak_days: u32,
    pub longest_streak_days: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct StreakView {
    pub current_days: u32,
    pub longest_days: u32,
    pub last_activity_date: Option<chrono::NaiveDate>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq)]
pub struct MyProgressView {
    pub total_xp: i64,
    pub level: u32,
    pub xp_today: i64,
    pub daily_goal_xp: i64,
    pub streak: StreakView,
    pub enrollments: Vec<EnrollmentView>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn page_query_is_bounded() {
        let ok = PageQuery {
            page: 2,
            page_size: 10,
        };
        assert_eq!(ok.limit_offset().unwrap(), (10, 10));

        let too_big = PageQuery {
            page: 1,
            page_size: 101,
        };
        assert!(too_big.limit_offset().is_err());

        let zero = PageQuery {
            page: 0,
            page_size: 10,
        };
        assert!(zero.limit_offset().is_err());
    }

    #[test]
    fn page_metadata_rounds_up() {
        let page = Page {
            items: vec![1, 2, 3],
            page: 1,
            page_size: 2,
            total: 5,
        };
        assert_eq!(page.total_pages(), 3);
    }

    #[test]
    fn internal_problem_does_not_leak_details() {
        let problem = ProblemDetails::internal();
        assert_eq!(problem.status, 500);
        assert!(!problem.detail.to_lowercase().contains("sql"));
        assert!(!problem.detail.to_lowercase().contains("panic"));
    }
}
