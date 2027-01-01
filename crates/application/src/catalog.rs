//! Catalog use cases: languages, courses, outlines and lesson content.
//!
//! Reads only. Authorization belongs to the HTTP layer: these functions return
//! content that is already restricted to published rows by the repository.

use std::collections::HashSet;
use std::sync::Arc;

use lingua_domain::DomainError;
use uuid::Uuid;

use crate::error::AppError;
use crate::ports::{
    CourseRow, LanguageRow, LearningRepository, LessonContentRow, LessonRow, UnitRow,
};

/// Collaborators of the catalog use cases.
#[derive(Clone)]
pub struct CatalogDeps {
    pub repo: Arc<dyn LearningRepository>,
}

#[derive(Debug, Clone)]
pub struct CourseUnit {
    pub unit: UnitRow,
    pub lessons: Vec<LessonRow>,
}

#[derive(Debug, Clone)]
pub struct CourseDetail {
    pub course: CourseRow,
    pub units: Vec<CourseUnit>,
    /// Empty for anonymous requests.
    pub completed_lesson_ids: HashSet<Uuid>,
    /// `None` when the caller is not enrolled (or not signed in).
    pub enrollment: Option<crate::ports::EnrollmentRow>,
}

pub async fn languages(deps: &CatalogDeps) -> Result<Vec<LanguageRow>, AppError> {
    deps.repo.list_languages().await
}

pub async fn courses(
    deps: &CatalogDeps,
    language_id: Option<Uuid>,
) -> Result<Vec<CourseRow>, AppError> {
    deps.repo.list_courses(language_id).await
}

/// Course detail with the learner's own completion flags when signed in.
///
/// `user_id` is passed separately from the course id so an anonymous visitor
/// and an enrolled learner receive the same course shape, differing only in the
/// progress fields.
pub async fn course_detail(
    deps: &CatalogDeps,
    course_id: Uuid,
    user_id: Option<Uuid>,
) -> Result<CourseDetail, AppError> {
    let course = deps
        .repo
        .course(course_id)
        .await?
        .ok_or(AppError::Domain(DomainError::NotFound("course".to_owned())))?;
    let outline = deps.repo.course_outline(course_id).await?;

    let mut completed_lesson_ids = HashSet::new();
    let mut enrollment = None;
    if let Some(user_id) = user_id {
        completed_lesson_ids = deps
            .repo
            .completed_lesson_ids(user_id, course_id)
            .await?
            .into_iter()
            .collect();
        enrollment = deps
            .repo
            .enrollments(user_id)
            .await?
            .into_iter()
            .find(|row| row.course_id == course_id);
    }

    Ok(CourseDetail {
        course,
        units: outline
            .into_iter()
            .map(|(unit, lessons)| CourseUnit { unit, lessons })
            .collect(),
        completed_lesson_ids,
        enrollment,
    })
}

/// Full lesson payload for the player. Grading keys stay server-side; the HTTP
/// adapter only maps `ExerciseRow.options` and never the correctness fields.
pub async fn lesson(deps: &CatalogDeps, lesson_id: Uuid) -> Result<LessonContentRow, AppError> {
    deps.repo
        .lesson_content(lesson_id)
        .await?
        .ok_or(AppError::Domain(DomainError::NotFound("lesson".to_owned())))
}
