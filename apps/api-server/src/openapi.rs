//! OpenAPI schema generation and Swagger UI mounting.

use axum::Router;
use utoipa::OpenApi;
use utoipa_swagger_ui::SwaggerUi;

/// OpenAPI document for the whole API.
///
/// `utoipa` derives the schema from `#[utoipa::path(...)]` annotations on
/// handlers and `ToSchema` on DTOs; no handwritten JSON.
#[derive(OpenApi)]
#[openapi(
    info(
        title = "Lingua API",
        description = "Foreign language learning platform REST API",
        version = "0.1.0"
    ),
    paths(
        crate::routes::health::live,
        crate::routes::health::ready,
        crate::routes::system::version,
        crate::routes::v1::ping::ping,
        crate::routes::auth::register,
        crate::routes::auth::login,
        crate::routes::auth::refresh,
        crate::routes::auth::logout,
        crate::routes::auth::me,
        crate::routes::v1::learning::languages,
        crate::routes::v1::learning::courses,
        crate::routes::v1::learning::course_detail,
        crate::routes::v1::learning::lesson,
        crate::routes::v1::learning::enroll,
        crate::routes::v1::learning::submit_attempt,
        crate::routes::v1::learning::my_enrollments,
        crate::routes::v1::learning::my_progress,
    ),
    components(
        schemas(
            lingua_api_contracts::ProblemDetails,
            lingua_api_contracts::Page<lingua_api_contracts::UserView>,
            lingua_api_contracts::UserView,
            lingua_api_contracts::RegisterRequest,
            lingua_api_contracts::LoginRequest,
            lingua_api_contracts::TokenPair,
            lingua_api_contracts::RefreshRequest,
            lingua_api_contracts::VerifyEmailRequest,
            lingua_api_contracts::PageQuery,
            lingua_api_contracts::LanguageView,
            lingua_api_contracts::CourseView,
            lingua_api_contracts::LessonSummaryView,
            lingua_api_contracts::UnitView,
            lingua_api_contracts::CourseDetailView,
            lingua_api_contracts::LessonBlockView,
            lingua_api_contracts::ExerciseOptionView,
            lingua_api_contracts::ExerciseView,
            lingua_api_contracts::LessonView,
            lingua_api_contracts::AnswerInput,
            lingua_api_contracts::SubmitAttemptRequest,
            lingua_api_contracts::ExerciseResultView,
            lingua_api_contracts::EnrollmentView,
            lingua_api_contracts::AttemptResultView,
            lingua_api_contracts::StreakView,
            lingua_api_contracts::MyProgressView,
            crate::routes::v1::ping::PingResponse,
            crate::routes::system::Version,
            crate::routes::health::Live,
            crate::routes::health::Ready,
        )
    ),
    tags(
        (name = "system", description = "Health and readiness probes"),
        (name = "auth", description = "Authentication and session management"),
        (name = "learning", description = "Catalog, lessons, attempts and progress"),
    )
)]
pub struct ApiDoc;

/// Mounts Swagger UI at `/docs` and the raw spec at `/docs/openapi.json`.
pub fn router() -> Router<crate::AppState> {
    let ui: Router<crate::AppState> = SwaggerUi::new("/docs")
        .url("/docs/openapi.json", ApiDoc::openapi())
        .into();
    ui
}
