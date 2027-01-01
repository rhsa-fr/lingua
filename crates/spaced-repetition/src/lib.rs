//! Deterministic review scheduling behind a small trait.
//!
//! Baseline is SM-2 (see `docs/07-learning-engine/spaced-repetition.md`); a
//! different algorithm is added by implementing [`Scheduler`] and a new
//! `algorithm` value in the database, never by silently swapping the maths.

use chrono::{DateTime, Duration, Utc};

/// Answer button shown after a review.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Grade {
    Again,
    Hard,
    Good,
    Easy,
}

impl Grade {
    /// Maps the four-button UI onto SM-2's 0..=5 quality scale.
    #[must_use]
    pub fn sm2_quality(self) -> u8 {
        match self {
            Self::Again => 2,
            Self::Hard => 3,
            Self::Good => 4,
            Self::Easy => 5,
        }
    }

    /// A grade below 3 is a lapse: the card is relearned from scratch.
    #[must_use]
    pub fn is_lapse(self) -> bool {
        self.sm2_quality() < 3
    }
}

/// The persisted SM-2 state of a card (mirrors `review_cards`).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct CardState {
    pub ease_factor: f64,
    pub interval_days: u32,
    pub repetitions: u32,
    pub lapses: u32,
}

impl Default for CardState {
    fn default() -> Self {
        Self {
            ease_factor: 2.5,
            interval_days: 0,
            repetitions: 0,
            lapses: 0,
        }
    }
}

impl CardState {
    pub const MIN_EASE: f64 = 1.30;
    pub const MAX_EASE: f64 = 3.00;
    pub const MAX_INTERVAL_DAYS: u32 = 3650;
}

/// Result of scheduling one review.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ScheduledReview {
    pub state: CardState,
    pub due_at: DateTime<Utc>,
}

/// Pluggable algorithm.
pub trait Scheduler: Send + Sync {
    /// Stable algorithm identifier written to `review_cards.algorithm`.
    fn algorithm(&self) -> &'static str;

    fn schedule(&self, state: CardState, grade: Grade, now: DateTime<Utc>) -> ScheduledReview;
}

/// The SM-2 baseline.
#[derive(Debug, Clone, Copy, Default)]
pub struct Sm2;

impl Scheduler for Sm2 {
    fn algorithm(&self) -> &'static str {
        "sm2"
    }

    fn schedule(&self, state: CardState, grade: Grade, now: DateTime<Utc>) -> ScheduledReview {
        let quality = f64::from(grade.sm2_quality());
        // EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02))
        let delta = 0.1 - (5.0 - quality) * (0.08 + (5.0 - quality) * 0.02);
        let ease_factor =
            (state.ease_factor + delta).clamp(CardState::MIN_EASE, CardState::MAX_EASE);

        if grade.is_lapse() {
            let next = CardState {
                ease_factor,
                interval_days: 1,
                repetitions: 0,
                lapses: state.lapses.saturating_add(1),
            };
            return ScheduledReview {
                state: next,
                due_at: now + Duration::days(1),
            };
        }

        let repetitions = state.repetitions.saturating_add(1);
        let interval_days = match repetitions {
            1 => 1,
            2 => 6,
            _ => {
                let grown = f64::from(state.interval_days.max(1)) * ease_factor;
                // `as u32` on a non-negative finite float saturates; the clamp
                // makes the 10-year cap explicit and testable.
                (grown.round() as u32).clamp(1, CardState::MAX_INTERVAL_DAYS)
            }
        };
        ScheduledReview {
            state: CardState {
                ease_factor,
                interval_days,
                repetitions,
                lapses: state.lapses,
            },
            due_at: now + Duration::days(i64::from(interval_days)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t0() -> DateTime<Utc> {
        DateTime::from_timestamp(1_800_000_000, 0).unwrap()
    }

    #[test]
    fn first_two_learning_steps_are_fixed() {
        let s = Sm2;
        let r1 = s.schedule(CardState::default(), Grade::Good, t0());
        assert_eq!(r1.state.interval_days, 1);
        assert_eq!(r1.state.repetitions, 1);
        let r2 = s.schedule(r1.state, Grade::Good, r1.due_at);
        assert_eq!(r2.state.interval_days, 6);
        assert_eq!(r2.due_at, r1.due_at + Duration::days(6));
    }

    #[test]
    fn lapse_resets_repetitions_and_counts_it() {
        let mature = CardState {
            interval_days: 30,
            repetitions: 5,
            ..CardState::default()
        };
        let r = Sm2.schedule(mature, Grade::Again, t0());
        assert_eq!(r.state.repetitions, 0);
        assert_eq!(r.state.interval_days, 1);
        assert_eq!(r.state.lapses, 1);
    }

    #[test]
    fn ease_is_clamped_to_documented_range() {
        let mut state = CardState::default();
        for _ in 0..40 {
            state = Sm2.schedule(state, Grade::Again, t0()).state;
        }
        assert_eq!(state.ease_factor, CardState::MIN_EASE);
        for _ in 0..40 {
            state = Sm2.schedule(state, Grade::Easy, t0()).state;
        }
        assert_eq!(state.ease_factor, CardState::MAX_EASE);
    }

    #[test]
    fn interval_is_capped() {
        let state = CardState {
            interval_days: 3600,
            repetitions: 20,
            ease_factor: 3.0,
            lapses: 0,
        };
        let r = Sm2.schedule(state, Grade::Easy, t0());
        assert_eq!(r.state.interval_days, CardState::MAX_INTERVAL_DAYS);
    }

    #[test]
    fn grades_are_monotonic_in_interval() {
        let state = CardState {
            interval_days: 10,
            repetitions: 3,
            ..CardState::default()
        };
        let hard = Sm2.schedule(state, Grade::Hard, t0()).state.interval_days;
        let good = Sm2.schedule(state, Grade::Good, t0()).state.interval_days;
        let easy = Sm2.schedule(state, Grade::Easy, t0()).state.interval_days;
        assert!(hard <= good && good < easy);
    }
}
