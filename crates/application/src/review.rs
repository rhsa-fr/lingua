//! Spaced-repetition use cases backed by the SM-2 scheduler crate.
//!
//! The application layer owns policy (quota, day boundaries); the pure
//! scheduling maths lives in `lingua-spaced-repetition` and persistence in the
//! `ReviewRepository` adapter.

use std::sync::Arc;

use chrono::{DateTime, Utc};
use lingua_domain::DomainError;
pub use lingua_spaced_repetition::Grade as ReviewGrade;
use lingua_spaced_repetition::{CardState, Grade, ScheduledReview, Scheduler, Sm2};
use uuid::Uuid;

use crate::clock::Clock;
use crate::error::AppError;
use crate::ports::{
    DueCardRow, ReviewCardStateRow, ReviewGradeWrite, ReviewRepository, ReviewSummaryRow,
};
use crate::time::local_day;

#[derive(Clone)]
pub struct ReviewDeps {
    pub repo: Arc<dyn ReviewRepository>,
    pub clock: Arc<dyn Clock>,
}

#[derive(Debug, Clone)]
pub struct ReviewGradeOutcome {
    pub card_id: Uuid,
    pub grade: Grade,
    pub ease_factor: f64,
    pub interval_days: u32,
    pub repetitions: u32,
    pub lapses: u32,
    pub due_at: DateTime<Utc>,
    pub reviewed_today: u32,
    pub due_count: u32,
}

pub async fn summary(deps: &ReviewDeps, user_id: Uuid) -> Result<ReviewSummaryRow, AppError> {
    let now = deps.clock.now();
    let timezone = deps.repo.user_timezone(user_id).await?;
    let (_, day_start) = local_day(now, &timezone);
    deps.repo.summary(user_id, now, day_start).await
}

pub async fn due_cards(
    deps: &ReviewDeps,
    user_id: Uuid,
    limit: i64,
    offset: i64,
) -> Result<(Vec<DueCardRow>, u32), AppError> {
    let now = deps.clock.now();
    let timezone = deps.repo.user_timezone(user_id).await?;
    let (_, day_start) = local_day(now, &timezone);
    let stats = deps.repo.summary(user_id, now, day_start).await?;
    let remaining = stats.daily_limit.saturating_sub(stats.reviewed_today);
    if remaining == 0 || offset >= i64::from(stats.due_count) {
        return Ok((Vec::new(), stats.due_count));
    }
    let effective_limit = limit.min(i64::from(remaining)).max(1);
    let cards = deps
        .repo
        .due_cards(user_id, now, effective_limit, offset)
        .await?;
    Ok((cards, stats.due_count))
}

pub async fn suspended_cards(
    deps: &ReviewDeps,
    user_id: Uuid,
    limit: i64,
    offset: i64,
) -> Result<(Vec<DueCardRow>, u32), AppError> {
    let now = deps.clock.now();
    let timezone = deps.repo.user_timezone(user_id).await?;
    let (_, day_start) = local_day(now, &timezone);
    let stats = deps.repo.summary(user_id, now, day_start).await?;
    if stats.suspended_cards == 0 || offset >= i64::from(stats.suspended_cards) {
        return Ok((Vec::new(), stats.suspended_cards));
    }
    let cards = deps
        .repo
        .suspended_cards(user_id, limit.max(1), offset)
        .await?;
    Ok((cards, stats.suspended_cards))
}

pub async fn grade_card(
    deps: &ReviewDeps,
    user_id: Uuid,
    card_id: Uuid,
    grade: Grade,
    response_ms: Option<u32>,
) -> Result<ReviewGradeOutcome, AppError> {
    let now = deps.clock.now();
    let timezone = deps.repo.user_timezone(user_id).await?;
    let (activity_date, day_start) = local_day(now, &timezone);
    let state = deps
        .repo
        .card_state(card_id, user_id)
        .await?
        .ok_or_else(|| AppError::Domain(DomainError::NotFound("review card".to_owned())))?;
    if state.suspended_at.is_some() {
        return Err(AppError::Domain(DomainError::Conflict(
            "review card is suspended".to_owned(),
        )));
    }
    if state.due_at > now {
        return Err(AppError::Domain(DomainError::Conflict(
            "review card is not due yet".to_owned(),
        )));
    }

    let before = CardState {
        ease_factor: state.ease_factor,
        interval_days: state.interval_days,
        repetitions: state.repetitions,
        lapses: state.lapses,
    };
    let ScheduledReview {
        state: after,
        due_at,
    } = Sm2.schedule(before, grade, now);

    let write = ReviewGradeWrite {
        card_id,
        user_id,
        grade: grade.sm2_quality(),
        reviewed_at: now,
        response_ms,
        interval_before_days: before.interval_days,
        interval_after_days: after.interval_days,
        ease_before: before.ease_factor,
        ease_after: after.ease_factor,
        repetitions_after: after.repetitions,
        lapses_after: after.lapses,
        due_at,
        activity_date,
    };
    deps.repo.save_grade(write).await?;

    let stats = deps.repo.summary(user_id, now, day_start).await?;
    Ok(ReviewGradeOutcome {
        card_id,
        grade,
        ease_factor: after.ease_factor,
        interval_days: after.interval_days,
        repetitions: after.repetitions,
        lapses: after.lapses,
        due_at,
        reviewed_today: stats.reviewed_today,
        due_count: stats.due_count,
    })
}

pub async fn set_suspended(
    deps: &ReviewDeps,
    user_id: Uuid,
    card_id: Uuid,
    suspended: bool,
) -> Result<(), AppError> {
    let now = deps.clock.now();
    if deps
        .repo
        .set_suspended(card_id, user_id, suspended, now)
        .await?
    {
        Ok(())
    } else {
        Err(AppError::Domain(DomainError::NotFound(
            "review card".to_owned(),
        )))
    }
}

/// Exposed for tests: converts a stored row into the scheduler's state type.
#[must_use]
pub fn state_from_row(row: &ReviewCardStateRow) -> CardState {
    CardState {
        ease_factor: row.ease_factor,
        interval_days: row.interval_days,
        repetitions: row.repetitions,
        lapses: row.lapses,
    }
}
