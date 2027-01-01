//! Learning context: attempts, scoring and completion rules.

use std::collections::BTreeMap;

use uuid::Uuid;

use crate::error::DomainError;
use crate::value::BasisPoints;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AttemptStatus {
    InProgress,
    Submitted,
    Abandoned,
    Expired,
}

impl AttemptStatus {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::InProgress => "in_progress",
            Self::Submitted => "submitted",
            Self::Abandoned => "abandoned",
            Self::Expired => "expired",
        }
    }
}

/// Per-exercise points accumulated during one lesson attempt.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ExerciseScore {
    awarded: u32,
    max: u32,
}

impl ExerciseScore {
    pub fn new(awarded: u32, max: u32) -> Result<Self, DomainError> {
        if awarded > max {
            return Err(DomainError::Invariant(
                "awarded points cannot exceed the exercise maximum".into(),
            ));
        }
        Ok(Self { awarded, max })
    }

    #[must_use]
    pub fn awarded(&self) -> u32 {
        self.awarded
    }

    #[must_use]
    pub fn max(&self) -> u32 {
        self.max
    }
}

/// Outcome of grading a whole lesson attempt.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LessonScore {
    pub points: u32,
    pub max_points: u32,
    pub ratio: BasisPoints,
    /// Score at or above this line counts as a completion.
    pub passed: bool,
}

impl LessonScore {
    /// Minimum ratio to complete a lesson, in basis points (70%).
    pub const PASS_THRESHOLD: u32 = 7_000;

    /// Tallies per-exercise scores. A lesson with zero possible points scores 0%.
    pub fn tally(scores: impl IntoIterator<Item = ExerciseScore>) -> Self {
        let mut points = 0u32;
        let mut max_points = 0u32;
        for s in scores {
            points = points.saturating_add(s.awarded);
            max_points = max_points.saturating_add(s.max);
        }
        let ratio = BasisPoints::ratio(points, max_points);
        Self {
            points,
            max_points,
            ratio,
            passed: ratio.value() >= Self::PASS_THRESHOLD,
        }
    }
}

/// A lesson attempt in progress.
///
/// Each exercise can be answered once; the map key is the exercise id. Answers
/// arrive one at a time, are graded server-side, and are locked once recorded.
#[derive(Debug, Clone)]
pub struct LessonAttempt {
    id: Uuid,
    user_id: Uuid,
    lesson_id: Uuid,
    lesson_version_id: Uuid,
    status: AttemptStatus,
    answered: BTreeMap<Uuid, ExerciseScore>,
}

impl LessonAttempt {
    #[must_use]
    pub fn start(id: Uuid, user_id: Uuid, lesson_id: Uuid, lesson_version_id: Uuid) -> Self {
        Self {
            id,
            user_id,
            lesson_id,
            lesson_version_id,
            status: AttemptStatus::InProgress,
            answered: BTreeMap::new(),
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
    pub fn lesson_id(&self) -> Uuid {
        self.lesson_id
    }

    #[must_use]
    pub fn lesson_version_id(&self) -> Uuid {
        self.lesson_version_id
    }

    #[must_use]
    pub fn status(&self) -> AttemptStatus {
        self.status
    }

    /// Records the graded outcome of one exercise.
    pub fn record_answer(
        &mut self,
        exercise_id: Uuid,
        score: ExerciseScore,
    ) -> Result<(), DomainError> {
        if self.status != AttemptStatus::InProgress {
            return Err(DomainError::InvalidTransition {
                entity: "lesson_attempt",
                from: self.status.as_str(),
                to: "in_progress",
            });
        }
        if self.answered.contains_key(&exercise_id) {
            return Err(DomainError::Conflict(
                "exercise already answered in this attempt".into(),
            ));
        }
        self.answered.insert(exercise_id, score);
        Ok(())
    }

    /// Scores exactly the exercises recorded so far.
    #[must_use]
    pub fn current_score(&self) -> LessonScore {
        LessonScore::tally(self.answered.values().cloned())
    }

    /// Submits the attempt, producing the final score.
    pub fn submit(&mut self) -> Result<LessonScore, DomainError> {
        if self.status != AttemptStatus::InProgress {
            return Err(DomainError::InvalidTransition {
                entity: "lesson_attempt",
                from: self.status.as_str(),
                to: "submitted",
            });
        }
        self.status = AttemptStatus::Submitted;
        Ok(self.current_score())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn score(awarded: u32, max: u32) -> ExerciseScore {
        ExerciseScore::new(awarded, max).unwrap()
    }

    #[test]
    fn awarded_cannot_exceed_max() {
        assert!(ExerciseScore::new(11, 10).is_err());
    }

    #[test]
    fn pass_threshold_is_seventy_percent() {
        let passing = LessonScore::tally(vec![score(7, 10)]);
        assert!(passing.passed);
        assert_eq!(passing.ratio.value(), 7_000);

        let failing = LessonScore::tally(vec![score(6, 10), score(0, 10)]);
        assert!(!failing.passed);
        assert_eq!(failing.ratio.value(), 3_000);
    }

    #[test]
    fn empty_lesson_is_not_passed() {
        let empty = LessonScore::tally(std::iter::empty());
        assert!(!empty.passed);
        assert_eq!(empty.max_points, 0);
    }

    #[test]
    fn attempt_locks_answers_and_submits_once() {
        let mut attempt = LessonAttempt::start(
            Uuid::now_v7(),
            Uuid::now_v7(),
            Uuid::now_v7(),
            Uuid::now_v7(),
        );
        let ex = Uuid::now_v7();
        attempt.record_answer(ex, score(5, 10)).unwrap();
        assert!(
            attempt.record_answer(ex, score(10, 10)).is_err(),
            "no regrade"
        );

        let final_score = attempt.submit().unwrap();
        assert_eq!(final_score.points, 5);
        assert!(attempt.submit().is_err(), "cannot submit twice");
        assert!(attempt.record_answer(Uuid::now_v7(), score(1, 1)).is_err());
    }
}
