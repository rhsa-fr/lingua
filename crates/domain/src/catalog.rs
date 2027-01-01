//! Catalog context: languages, level frameworks, learning paths, courses,
//! units and lessons.

use uuid::Uuid;

use crate::error::DomainError;
use crate::value::Slug;

/// A life-cycle status shared by all publishable content aggregates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PublicationStatus {
    Draft,
    InReview,
    Published,
    Archived,
}

impl PublicationStatus {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Draft => "draft",
            Self::InReview => "in_review",
            Self::Published => "published",
            Self::Archived => "archived",
        }
    }

    /// The only legal transitions of the editorial workflow.
    #[must_use]
    pub fn can_transition_to(self, next: Self) -> bool {
        matches!(
            (self, next),
            (Self::Draft, Self::InReview)
                | (
                    Self::InReview,
                    Self::Draft | Self::Published | Self::Archived
                )
                | (Self::Published, Self::Archived)
                | (Self::Archived, Self::Draft)
        )
    }

    pub fn transition_to(self, next: Self) -> Result<Self, DomainError> {
        if self.can_transition_to(next) {
            Ok(next)
        } else {
            Err(DomainError::InvalidTransition {
                entity: "publication",
                from: self.as_str(),
                to: next.as_str(),
            })
        }
    }
}

/// A language users can learn, e.g. Japanese.
#[derive(Debug, Clone)]
pub struct Language {
    id: Uuid,
    code: String,
    name_en: String,
    name_native: String,
    text_direction: TextDirection,
    is_active: bool,
    sort_order: u16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextDirection {
    Ltr,
    Rtl,
}

impl TextDirection {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Ltr => "ltr",
            Self::Rtl => "rtl",
        }
    }
}

impl Language {
    /// Creates a language. `code` is a BCP-47-ish tag validated by the same
    /// shape the database check constraint enforces.
    pub fn new(
        id: Uuid,
        code: &str,
        name_en: &str,
        name_native: &str,
        text_direction: TextDirection,
        sort_order: u16,
    ) -> Result<Self, DomainError> {
        if !is_valid_language_code(code) {
            return Err(DomainError::Validation {
                field: "language.code",
                message: "expected a lowercase language tag such as 'en' or 'zh-Hans'",
            });
        }
        if name_en.trim().is_empty() || name_native.trim().is_empty() {
            return Err(DomainError::Validation {
                field: "language.name",
                message: "english and native names are required",
            });
        }
        Ok(Self {
            id,
            code: code.to_owned(),
            name_en: name_en.trim().to_owned(),
            name_native: name_native.trim().to_owned(),
            text_direction,
            is_active: true,
            sort_order,
        })
    }

    #[must_use]
    pub fn id(&self) -> Uuid {
        self.id
    }

    #[must_use]
    pub fn code(&self) -> &str {
        &self.code
    }

    /// English display name (`"Mandarin Chinese"`).
    #[must_use]
    pub fn name_en(&self) -> &str {
        &self.name_en
    }

    #[must_use]
    pub fn name_native(&self) -> &str {
        &self.name_native
    }

    #[must_use]
    pub fn text_direction(&self) -> TextDirection {
        self.text_direction
    }

    #[must_use]
    pub fn is_active(&self) -> bool {
        self.is_active
    }

    #[must_use]
    pub fn sort_order(&self) -> u16 {
        self.sort_order
    }

    /// Deactivation is preferred over deletion: courses and history keep
    /// pointing at the language row (`ON DELETE RESTRICT` in the schema).
    pub fn deactivate(&mut self) {
        self.is_active = false;
    }
}

fn is_valid_language_code(code: &str) -> bool {
    let mut segments = code.split('-');
    let Some(primary) = segments.next() else {
        return false;
    };
    let primary_ok =
        (2..=3).contains(&primary.len()) && primary.chars().all(|c| c.is_ascii_lowercase());
    let rest_ok = segments
        .all(|s| (2..=8).contains(&s.len()) && s.chars().all(|c| c.is_ascii_alphanumeric()));
    primary_ok && rest_ok
}

/// A course is the unit a learner enrolls in; it belongs to exactly one language.
#[derive(Debug, Clone)]
pub struct Course {
    id: Uuid,
    language_id: Uuid,
    slug: Slug,
    title: String,
    status: PublicationStatus,
    estimated_minutes: Option<u32>,
}

impl Course {
    pub fn new(
        id: Uuid,
        language_id: Uuid,
        slug: Slug,
        title: &str,
        estimated_minutes: Option<u32>,
    ) -> Result<Self, DomainError> {
        if title.trim().is_empty() {
            return Err(DomainError::MissingField {
                field: "course.title",
            });
        }
        if estimated_minutes == Some(0) {
            return Err(DomainError::Validation {
                field: "course.estimated_minutes",
                message: "must be positive when present",
            });
        }
        Ok(Self {
            id,
            language_id,
            slug,
            title: title.trim().to_owned(),
            status: PublicationStatus::Draft,
            estimated_minutes,
        })
    }

    #[must_use]
    pub fn id(&self) -> Uuid {
        self.id
    }

    #[must_use]
    pub fn language_id(&self) -> Uuid {
        self.language_id
    }

    #[must_use]
    pub fn slug(&self) -> &Slug {
        &self.slug
    }

    /// Human-readable title (`"Bahasa Jepang A1"`).
    #[must_use]
    pub fn title(&self) -> &str {
        &self.title
    }

    #[must_use]
    pub fn status(&self) -> PublicationStatus {
        self.status
    }

    #[must_use]
    pub fn estimated_minutes(&self) -> Option<u32> {
        self.estimated_minutes
    }

    pub fn transition(&mut self, next: PublicationStatus) -> Result<(), DomainError> {
        self.status = self.status.transition_to(next)?;
        Ok(())
    }

    /// Only published courses may be enrolled in by learners.
    #[must_use]
    pub fn is_enrollable(&self) -> bool {
        self.status == PublicationStatus::Published
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn uuid() -> Uuid {
        Uuid::now_v7()
    }

    #[test]
    fn workflow_only_allows_declared_transitions() {
        use PublicationStatus::*;
        assert!(Draft.can_transition_to(InReview));
        assert!(!Draft.can_transition_to(Published), "must pass review");
        assert!(InReview.can_transition_to(Published));
        assert!(Published.can_transition_to(Archived));
        assert!(!Archived.can_transition_to(Published));
        assert!(Archived.can_transition_to(Draft));
    }

    #[test]
    fn course_starts_as_draft_and_is_not_enrollable() {
        let course = Course::new(
            uuid(),
            uuid(),
            Slug::parse("japanese-a1").unwrap(),
            "Bahasa Jepang A1",
            Some(600),
        )
        .unwrap();
        assert_eq!(course.status(), PublicationStatus::Draft);
        assert!(!course.is_enrollable());
    }

    #[test]
    fn course_cannot_skip_review() {
        let mut course = Course::new(
            uuid(),
            uuid(),
            Slug::parse("japanese-a1").unwrap(),
            "Bahasa Jepang A1",
            None,
        )
        .unwrap();
        assert!(course.transition(PublicationStatus::Published).is_err());
        course.transition(PublicationStatus::InReview).unwrap();
        course.transition(PublicationStatus::Published).unwrap();
        assert!(course.is_enrollable());
    }

    #[test]
    fn language_code_validation() {
        let l = Language::new(uuid(), "zh-Hans", "Mandarin", "中文", TextDirection::Ltr, 0);
        assert!(l.is_ok());
        assert!(Language::new(uuid(), "EN", "English", "English", TextDirection::Ltr, 0).is_err());
        assert!(
            Language::new(uuid(), "en_US", "English", "English", TextDirection::Ltr, 0).is_err()
        );
        assert!(Language::new(uuid(), "en", " ", "English", TextDirection::Ltr, 0).is_err());
    }
}
