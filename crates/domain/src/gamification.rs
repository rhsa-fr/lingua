//! Gamification context: XP ledger, daily goals, streaks, achievements.
//!
//! XP is never stored as a single mutable counter. Every change appends a
//! transaction row; the displayed total is a derived sum (`xp_transactions`).

use chrono::{DateTime, Datelike, NaiveDate, Utc};
use uuid::Uuid;

use crate::error::DomainError;

/// One append-only ledger entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct XpTransaction {
    pub id: Uuid,
    pub user_id: Uuid,
    pub delta: i64,
    pub reason: XpGrantReason,
    /// Ensures the same business event can never credit XP twice. Mirrors the
    /// unique ledger key and backs the offline idempotency path.
    pub idempotency_key: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum XpGrantReason {
    LessonFirstCompletion,
    ExerciseCorrect,
    ReviewCompleted,
    StreakMilestone,
    DailyGoalReached,
    AchievementUnlocked,
    Manual,
}

impl XpGrantReason {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::LessonFirstCompletion => "lesson_first_completion",
            Self::ExerciseCorrect => "exercise_correct",
            Self::ReviewCompleted => "review_completed",
            Self::StreakMilestone => "streak_milestone",
            Self::DailyGoalReached => "daily_goal_reached",
            Self::AchievementUnlocked => "achievement_unlocked",
            Self::Manual => "manual",
        }
    }
}

/// Sum of a slice of ledger entries starting from an opening balance.
#[must_use]
pub fn balance(entries: impl IntoIterator<Item = XpTransaction>, opening: i32) -> i64 {
    entries.into_iter().map(|entry| entry.delta).sum::<i64>() + i64::from(opening)
}

/// Daily streak bookkeeping.
///
/// A streak is a calendar concept, not an instant: one review session must
/// advance the streak by at most one day, no matter how many exercises it
/// contains.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Streak {
    pub current_days: u32,
    pub longest_days: u32,
    pub last_activity_date: Option<NaiveDate>,
    pub streak_started_on: Option<NaiveDate>,
    pub grace_days_used: u8,
}

impl Streak {
    /// One missed calendar day is tolerated before the streak resets.
    pub const GRACE_DAYS: u8 = 1;

    #[must_use]
    pub fn new() -> Self {
        Self {
            current_days: 0,
            longest_days: 0,
            last_activity_date: None,
            streak_started_on: None,
            grace_days_used: 0,
        }
    }

    /// Returns the new streak after activity on `date`, expressed in the
    /// learner's local calendar. Must be called inside the same transaction
    /// that records the activity, so the two cannot drift apart.
    pub fn advance(&mut self, date: NaiveDate) -> Result<(), DomainError> {
        if date.year() < 1970 || date.year() > 2100 {
            return Err(DomainError::OutOfRange {
                field: "activity_date",
                min: 1970,
                max: 2100,
            });
        }
        if Some(date) == self.last_activity_date {
            // Same local day: already counted, even if the user studied twice.
            return Ok(());
        }
        if let Some(last) = self.last_activity_date {
            if date <= last {
                // Clock corrections can surface an earlier date; never award
                // for it and never destroy the current run.
                return Ok(());
            }
            let gap = u32::try_from((date - last).num_days()).unwrap_or(0);
            // The gap counts calendar days between activities; one day of gap
            // is a consecutive day, anything above that is a skipped day.
            let skipped = gap.saturating_sub(1);
            let grace_left =
                u32::from(Self::GRACE_DAYS).saturating_sub(u32::from(self.grace_days_used));
            if skipped > grace_left {
                self.current_days = 1;
                self.streak_started_on = Some(date);
                self.grace_days_used = 0;
                self.longest_days = self.longest_days.max(1);
                self.last_activity_date = Some(date);
                return Ok(());
            }
            if skipped > 0 {
                // Skipped days are absorbed by the grace allowance, which is
                // spent, not replenished, within one streak run.
                self.grace_days_used = self
                    .grace_days_used
                    .saturating_add(u8::try_from(skipped).unwrap_or(u8::MAX));
            }
        } else {
            self.streak_started_on = Some(date);
            self.current_days = 1;
            self.longest_days = 1;
            self.last_activity_date = Some(date);
            return Ok(());
        }
        self.current_days = self.current_days.saturating_add(1);
        self.longest_days = self.longest_days.max(self.current_days);
        self.last_activity_date = Some(date);
        Ok(())
    }
}

impl Default for Streak {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AchievementTrigger {
    LessonsCompleted { threshold: u32 },
    VocabularyCount { threshold: u32 },
    StreakDays { threshold: u32 },
    AccuracyBasisPoints { threshold: u32 },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Achievement {
    pub id: Uuid,
    pub code: String,
    pub trigger: AchievementTrigger,
    pub xp_reward: u32,
}

impl Achievement {
    /// Evaluates whether the current counters satisfy every dimension of the
    /// trigger. Thresholds are evaluated independently so adding a dimension
    /// never silently relaxes an existing achievement.
    #[must_use]
    pub fn is_satisfied(
        &self,
        lessons: u32,
        vocabulary: u32,
        streak_days: u32,
        accuracy_basis_points: u32,
    ) -> bool {
        match self.trigger {
            AchievementTrigger::LessonsCompleted { threshold } => lessons >= threshold,
            AchievementTrigger::VocabularyCount { threshold } => vocabulary >= threshold,
            AchievementTrigger::StreakDays { threshold } => streak_days >= threshold,
            AchievementTrigger::AccuracyBasisPoints { threshold } => {
                accuracy_basis_points >= threshold
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(offset_days: i64) -> NaiveDate {
        NaiveDate::from_ymd_opt(2026, 12, 8)
            .unwrap()
            .checked_add_signed(chrono::Duration::days(offset_days))
            .unwrap()
    }

    #[test]
    fn opening_balance_plus_entries() {
        let entry = XpTransaction {
            id: Uuid::now_v7(),
            user_id: Uuid::now_v7(),
            delta: 120,
            reason: XpGrantReason::LessonFirstCompletion,
            idempotency_key: "lesson_completion:1".into(),
            created_at: DateTime::from_timestamp(1_800_000_000, 0).unwrap(),
        };
        assert_eq!(balance([entry.clone()], 100), 220);
        assert_eq!(balance([entry], -50), 70);
    }

    #[test]
    fn same_local_day_does_not_double_count() {
        let mut streak = Streak::new();
        streak.advance(day(0)).unwrap();
        streak.advance(day(0)).unwrap();
        assert_eq!(streak.current_days, 1);
        assert_eq!(streak.longest_days, 1);
        assert_eq!(streak.streak_started_on, Some(day(0)));
    }

    #[test]
    fn consecutive_days_extend_the_run() {
        let mut streak = Streak::new();
        for offset in 0..3 {
            streak.advance(day(offset)).unwrap();
        }
        assert_eq!(streak.current_days, 3);
        assert_eq!(streak.longest_days, 3);
        assert_eq!(streak.grace_days_used, 0);
    }

    #[test]
    fn one_missing_day_is_tolerated() {
        let mut streak = Streak::new();
        streak.advance(day(0)).unwrap();
        streak.advance(day(1)).unwrap();
        // 12-10 is skipped; activity resumes on 12-11.
        streak.advance(day(3)).unwrap();
        assert_eq!(streak.current_days, 3);
        assert_eq!(streak.grace_days_used, 1);
    }

    #[test]
    fn grace_is_spent_within_a_run_not_replenished() {
        let mut streak = Streak::new();
        streak.advance(day(0)).unwrap(); // 12-08
        streak.advance(day(2)).unwrap(); // skip 12-09, grace spent
        assert_eq!(streak.current_days, 2);
        streak.advance(day(4)).unwrap(); // skip 12-11, no grace left
        assert_eq!(streak.current_days, 1);
        assert_eq!(streak.longest_days, 2);
        assert_eq!(streak.grace_days_used, 0);
    }

    #[test]
    fn second_missing_day_resets() {
        let mut streak = Streak::new();
        for offset in 0..3 {
            streak.advance(day(offset)).unwrap();
        }
        // Back after a full week: no longer tolerated.
        streak.advance(day(7)).unwrap();
        assert_eq!(streak.current_days, 1);
        assert_eq!(streak.longest_days, 3);
        assert_eq!(streak.grace_days_used, 0);
    }

    #[test]
    fn older_date_is_ignored() {
        let mut streak = Streak::new();
        streak.advance(day(5)).unwrap();
        streak.advance(day(3)).unwrap();
        assert_eq!(streak.current_days, 1);
        assert_eq!(streak.last_activity_date, Some(day(5)));
    }

    #[test]
    fn achievement_threshold_checks() {
        let achievement = Achievement {
            id: Uuid::now_v7(),
            code: "first_lesson".into(),
            trigger: AchievementTrigger::LessonsCompleted { threshold: 1 },
            xp_reward: 10,
        };
        assert!(achievement.is_satisfied(1, 0, 0, 0));
        assert!(!achievement.is_satisfied(0, 0, 0, 0));
    }

    #[test]
    fn pre_epoch_day_is_rejected() {
        let pre_epoch = NaiveDate::from_ymd_opt(1969, 12, 31).unwrap();
        assert!(Streak::new().advance(pre_epoch).is_err());
    }

    #[test]
    fn same_day_after_grace_is_still_idempotent() {
        let mut streak = Streak::new();
        streak.advance(day(0)).unwrap();
        streak.advance(day(2)).unwrap();
        let snapshot = streak.clone();
        streak.advance(day(2)).unwrap();
        assert_eq!(streak, snapshot);
    }
}
