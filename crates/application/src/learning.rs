//! Learning use cases: enrollment, lesson submission, progress.
//!
//! Scoring and XP rules live here, not in HTTP handlers and not in SQL. The
//! repository only persists what this layer decided.

use std::collections::BTreeMap;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use lingua_domain::DomainError;
use lingua_domain::gamification::{Streak, XpTransaction};
use lingua_domain::learning::{ExerciseScore, LessonAttempt};
use lingua_learning_engine::{Feedback, GradedAnswer, GradingKey, SubmittedAnswer, grade};
use uuid::Uuid;

use crate::clock::Clock;
use crate::error::AppError;
use crate::ports::{
    AnswerWrite, CompletionWrite, EnrollmentRow, ExerciseRow, LearningRepository, LessonContentRow,
    SubmissionWrite, UserStatsRow, XpEntryWrite,
};

/// XP and pacing rules from PRD §8. Values are configuration, never hardcoded
/// at a call site; the defaults mirror the product document.
#[derive(Debug, Clone, Copy)]
pub struct LearningPolicy {
    pub xp_per_correct: i64,
    pub xp_lesson_completion: i64,
    pub xp_perfect_bonus: i64,
    pub xp_first_completion: i64,
    pub daily_goal_xp: i64,
    /// XP per level in the simple, documented progression used until the real
    /// level curve is specified.
    pub level_xp_step: i64,
}

impl Default for LearningPolicy {
    fn default() -> Self {
        Self {
            xp_per_correct: 1,
            xp_lesson_completion: 10,
            xp_perfect_bonus: 5,
            xp_first_completion: 10,
            daily_goal_xp: 20,
            level_xp_step: 100,
        }
    }
}

#[derive(Clone)]
pub struct LearningDeps {
    pub repo: Arc<dyn LearningRepository>,
    pub clock: Arc<dyn Clock>,
    pub policy: LearningPolicy,
}

#[derive(Debug, Clone)]
pub struct SubmitOutcome {
    pub attempt_id: Uuid,
    pub points: u32,
    pub max_points: u32,
    pub score_basis_points: u32,
    pub passed: bool,
    pub xp_earned: i64,
    pub correct_count: u32,
    pub total_exercises: u32,
    pub results: Vec<AnswerOutcome>,
    pub enrollment: Option<EnrollmentRow>,
    pub total_xp: i64,
    pub level: u32,
    pub streak: Streak,
}

#[derive(Debug, Clone)]
pub struct AnswerOutcome {
    pub exercise_id: Uuid,
    pub is_correct: bool,
    pub awarded_percent: u8,
    pub feedback: &'static str,
    pub correct_option_id: Option<Uuid>,
}

/// Enrolls the user, or returns the existing enrollment (idempotent).
pub async fn enroll(
    deps: &LearningDeps,
    user_id: Uuid,
    course_id: Uuid,
) -> Result<EnrollmentRow, AppError> {
    deps.repo
        .enroll(user_id, course_id, deps.clock.now())
        .await?
        .ok_or(AppError::Domain(DomainError::NotFound("course".to_owned())))
}

pub async fn progress(
    deps: &LearningDeps,
    user_id: Uuid,
) -> Result<(UserStatsRow, Vec<EnrollmentRow>), AppError> {
    let now = deps.clock.now();
    let stats = deps.repo.user_stats(user_id, start_of_day(now)).await?;
    let enrollments = deps.repo.enrollments(user_id).await?;
    Ok((stats, enrollments))
}

pub async fn lesson(deps: &LearningDeps, lesson_id: Uuid) -> Result<LessonContentRow, AppError> {
    deps.repo
        .lesson_content(lesson_id)
        .await?
        .ok_or(AppError::Domain(DomainError::NotFound("lesson".to_owned())))
}

/// Grades a full set of answers, then writes attempt, completions and XP in one
/// transaction. The client never sends a score or an XP amount.
pub async fn submit(
    deps: &LearningDeps,
    user_id: Uuid,
    lesson_id: Uuid,
    answers: &[(Uuid, Option<Uuid>, Option<String>)],
) -> Result<SubmitOutcome, AppError> {
    let content = deps
        .repo
        .lesson_content(lesson_id)
        .await?
        .ok_or(AppError::Domain(DomainError::NotFound("lesson".to_owned())))?;

    let enrollment = deps
        .repo
        .enrollments(user_id)
        .await?
        .into_iter()
        .find(|row| row.course_id == content.course_id)
        .ok_or_else(|| AppError::Conflict("enroll in the course before submitting".into()))?;

    let by_exercise: BTreeMap<Uuid, (Option<Uuid>, Option<String>)> = answers
        .iter()
        .map(|(id, selected, text)| (*id, (*selected, text.clone())))
        .collect();
    if answers.len() != by_exercise.len() {
        return Err(validation("answers", "duplicate exercise id"));
    }
    for exercise_id in by_exercise.keys() {
        if !content.exercises.iter().any(|ex| ex.id == *exercise_id) {
            return Err(validation(
                "answers",
                "exercise does not belong to this lesson",
            ));
        }
    }

    let now = deps.clock.now();
    let attempt_id = Uuid::now_v7();
    let mut attempt = LessonAttempt::start(attempt_id, user_id, lesson_id, content.version_id);

    let mut writes = Vec::with_capacity(content.exercises.len());
    let mut outcomes = Vec::with_capacity(content.exercises.len());
    let mut correct_count = 0u32;

    for exercise in &content.exercises {
        let answer = by_exercise.get(&exercise.id).cloned();
        let graded = match &answer {
            Some((Some(option), _)) => {
                grade_exercise(exercise, &SubmittedAnswer::Choice(option.to_string()))
            }
            Some((None, Some(text))) if !text.trim().is_empty() => {
                grade_exercise(exercise, &SubmittedAnswer::Text(text.clone()))
            }
            // Unanswered exercises count as zero; they still produce a stored
            // attempt row so history reflects what the learner submitted.
            _ => GradedAnswer {
                is_correct: false,
                awarded_percent: 0,
                feedback: Feedback::Incorrect,
            },
        };
        let points = u32::from(exercise.points);
        let awarded = u32::from(graded.awarded_percent) * points / 100;
        if graded.is_correct {
            correct_count = correct_count.saturating_add(1);
        }
        let score = ExerciseScore::new(awarded, points)?;
        attempt.record_answer(exercise.id, score)?;

        let answer_json = match &answer {
            Some((Some(option), _)) => SubmittedAnswer::Choice(option.to_string()),
            Some((None, Some(text))) => SubmittedAnswer::Text(text.clone()),
            _ => SubmittedAnswer::Text(String::new()),
        };
        writes.push(AnswerWrite {
            exercise_id: exercise.id,
            answer: serde_json::to_value(&answer_json).unwrap_or_else(|_| serde_json::json!({})),
            is_correct: graded.is_correct,
            awarded_points: i64::from(awarded),
            awarded_percent: graded.awarded_percent,
        });
        outcomes.push(AnswerOutcome {
            exercise_id: exercise.id,
            is_correct: graded.is_correct,
            awarded_percent: graded.awarded_percent,
            feedback: feedback_str(&graded.feedback),
            correct_option_id: if exercise.correct_option.is_some() {
                exercise.correct_option
            } else {
                None
            },
        });
    }

    let score = attempt.submit()?;
    let passed = score.passed;
    let first_completion = passed && !deps.repo.has_completed_lesson(user_id, lesson_id).await?;

    let mut xp = Vec::new();
    if correct_count > 0 {
        push_xp(
            &mut xp,
            deps.policy.xp_per_correct * i64::from(correct_count),
            "exercise_correct",
            attempt_id,
            format!("xp:{attempt_id}:exercise_correct"),
        );
    }
    if passed {
        push_xp(
            &mut xp,
            deps.policy.xp_lesson_completion,
            "lesson_completion",
            attempt_id,
            format!("xp:{attempt_id}:lesson_completion"),
        );
        if score.max_points > 0 && score.points == score.max_points {
            push_xp(
                &mut xp,
                deps.policy.xp_perfect_bonus,
                "lesson_completion",
                attempt_id,
                format!("xp:{attempt_id}:perfect"),
            );
        }
        if first_completion {
            // Keyed by lesson, not attempt: a retry can never pay this twice.
            push_xp(
                &mut xp,
                deps.policy.xp_first_completion,
                "lesson_completion",
                attempt_id,
                format!("xp:first:{user_id}:{lesson_id}"),
            );
        }
    }
    let xp_earned: i64 = xp.iter().map(|entry| entry.amount).sum();

    let day_start = start_of_day(now);
    let stats = deps.repo.user_stats(user_id, day_start).await?;
    let mut streak = stats.streak.clone();
    // PRD §8.2: the streak advances once the day's XP reaches the daily goal.
    if stats.xp_today + xp_earned >= deps.policy.daily_goal_xp {
        streak.advance(now.date_naive())?;
    }

    let submission = SubmissionWrite {
        attempt_id,
        user_id,
        lesson_id,
        lesson_version_id: content.version_id,
        enrollment_id: Some(enrollment.id),
        points: score.points,
        max_points: score.max_points,
        score_basis_points: score.ratio.value(),
        answers: writes,
        completion: passed.then(|| CompletionWrite {
            id: Uuid::now_v7(),
            is_first_completion: first_completion,
        }),
        xp,
        streak: streak.clone(),
        activity_date: now.date_naive(),
        activity_xp: xp_earned,
        exercises_answered: u32::try_from(content.exercises.len()).unwrap_or(0),
        level_xp_step: deps.policy.level_xp_step,
    };
    deps.repo.save_submission(submission).await?;

    let enrollment = deps
        .repo
        .enrollments(user_id)
        .await?
        .into_iter()
        .find(|row| row.course_id == content.course_id);
    let total_xp = stats.total_xp + xp_earned;

    Ok(SubmitOutcome {
        attempt_id,
        points: score.points,
        max_points: score.max_points,
        score_basis_points: score.ratio.value(),
        passed,
        xp_earned,
        correct_count,
        total_exercises: u32::try_from(content.exercises.len()).unwrap_or(0),
        results: outcomes,
        enrollment,
        total_xp,
        level: level_for(total_xp, deps.policy.level_xp_step),
        streak,
    })
}

/// Plain-ledger total, exposed for tests and future reconciliation jobs.
#[must_use]
pub fn xp_balance(entries: &[XpTransaction], opening: i32) -> i64 {
    lingua_domain::gamification::balance(entries.iter().cloned(), opening)
}

#[must_use]
pub fn level_for(total_xp: i64, step: i64) -> u32 {
    if step <= 0 || total_xp <= 0 {
        return 1;
    }
    u32::try_from(total_xp / step + 1).unwrap_or(u32::MAX)
}

fn push_xp(
    target: &mut Vec<XpEntryWrite>,
    amount: i64,
    reason: &'static str,
    attempt_id: Uuid,
    key: String,
) {
    if amount <= 0 {
        return;
    }
    target.push(XpEntryWrite {
        id: Uuid::now_v7(),
        amount,
        reason,
        source_type: "lesson_attempt",
        source_id: attempt_id,
        idempotency_key: key,
    });
}

fn grade_exercise(exercise: &ExerciseRow, answer: &SubmittedAnswer) -> GradedAnswer {
    let key = GradingKey {
        correct_option: exercise.correct_option.map(|id| id.to_string()),
        accepted_texts: exercise.accepted_texts.clone(),
        correct_tokens: Vec::new(),
        correct_pairs: Vec::new(),
        gradable: exercise.exercise_type != "speak_repeat",
    };
    grade(&key, answer)
}

fn feedback_str(feedback: &Feedback) -> &'static str {
    match feedback {
        Feedback::Correct => "correct",
        Feedback::Incorrect => "incorrect",
        Feedback::Partial { .. } => "partial",
        Feedback::Recorded => "recorded",
    }
}

fn validation(field: &'static str, message: &'static str) -> AppError {
    AppError::Domain(DomainError::Validation { field, message })
}

/// UTC midnight. Per-user time zones arrive with the profile slice; until then
/// the server documents UTC as the activity calendar (see api-reference).
fn start_of_day(now: DateTime<Utc>) -> DateTime<Utc> {
    now.date_naive()
        .and_hms_opt(0, 0, 0)
        .map_or(now, |naive| naive.and_utc())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn level_curve_is_positive_and_monotonic() {
        assert_eq!(level_for(0, 100), 1);
        assert_eq!(level_for(99, 100), 1);
        assert_eq!(level_for(100, 100), 2);
        assert_eq!(level_for(250, 100), 3);
        assert_eq!(level_for(-5, 100), 1);
        assert_eq!(level_for(500, 0), 1);
    }

    #[test]
    fn start_of_day_is_utc_midnight() {
        let now = DateTime::from_timestamp(1_800_000_000, 0).unwrap();
        let start = start_of_day(now);
        assert_eq!(start.date_naive(), now.date_naive());
        assert_eq!(start.time(), chrono::NaiveTime::MIN);
    }
}
