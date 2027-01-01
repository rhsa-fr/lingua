//! Progress context: enrollment aggregates.

use uuid::Uuid;

use crate::value::BasisPoints;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EnrollmentStatus {
    Active,
    Completed,
    Dropped,
}

impl EnrollmentStatus {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Active => "active",
            Self::Completed => "completed",
            Self::Dropped => "dropped",
        }
    }
}

/// A learner's membership in a course, plus the derived progress counters.
///
/// The counters are a cache of facts owned by `lesson_completions`; they are
/// only ever updated inside the same transaction that records a completion.
#[derive(Debug, Clone)]
pub struct Enrollment {
    id: Uuid,
    user_id: Uuid,
    course_id: Uuid,
    status: EnrollmentStatus,
    completed_lessons: u32,
    total_lessons: u32,
}

impl Enrollment {
    #[must_use]
    pub fn new(id: Uuid, user_id: Uuid, course_id: Uuid, total_lessons: u32) -> Self {
        Self {
            id,
            user_id,
            course_id,
            status: EnrollmentStatus::Active,
            completed_lessons: 0,
            total_lessons,
        }
    }

    #[must_use]
    pub fn id(&self) -> Uuid {
        self.id
    }

    #[must_use]
    pub fn user_id(&self) -> Uuid {
        self.user_id
    }

    #[must_use]
    pub fn course_id(&self) -> Uuid {
        self.course_id
    }

    #[must_use]
    pub fn status(&self) -> EnrollmentStatus {
        self.status
    }

    #[must_use]
    pub fn progress(&self) -> BasisPoints {
        BasisPoints::ratio(self.completed_lessons, self.total_lessons)
    }

    /// Applies one first-time completion. Idempotency is guaranteed upstream
    /// (lesson completions are unique per user+lesson), so this only counts.
    pub fn record_completion(&mut self) {
        if self.status != EnrollmentStatus::Active {
            return;
        }
        self.completed_lessons = (self.completed_lessons + 1).min(self.total_lessons);
        if self.completed_lessons == self.total_lessons && self.total_lessons > 0 {
            self.status = EnrollmentStatus::Completed;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enrollment_completes_when_all_lessons_done() {
        let mut e = Enrollment::new(Uuid::now_v7(), Uuid::now_v7(), Uuid::now_v7(), 2);
        assert_eq!(e.progress().value(), 0);
        e.record_completion();
        assert_eq!(e.progress().value(), 5_000);
        assert_eq!(e.status(), EnrollmentStatus::Active);
        e.record_completion();
        assert_eq!(e.progress().value(), 10_000);
        assert_eq!(e.status(), EnrollmentStatus::Completed);
        // Further completions do not overflow.
        e.record_completion();
        assert_eq!(e.progress().value(), 10_000);
    }
}
