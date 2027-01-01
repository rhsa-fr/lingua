//! Review context: SM-2 spaced repetition as a pure function.

use chrono::{DateTime, Duration, Utc};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ReviewGrade {
    Again,
    Hard,
    Good,
    Easy,
}

impl ReviewGrade {
    /// Maps the four-button UI onto SM-2's 0..=5 quality scale.
    #[must_use]
    pub fn sm2_quality(self) -> u8 {
        match self {
            Self::Again => 1,
            Self::Hard => 3,
            Self::Good => 4,
            Self::Easy => 5,
        }
    }

    /// The four grades map to distinct qualities, so the scheduler can rely on
    /// a strict ordering (Again < Hard < Good < Easy).
    #[must_use]
    pub fn all() -> [Self; 4] {
        [Self::Again, Self::Hard, Self::Good, Self::Easy]
    }
}

/// Current SM-2 state of one card.
#[derive(Debug, Clone, PartialEq)]
pub struct ReviewState {
    pub ease_factor: f64,
    pub interval_days: u32,
    pub repetitions: u32,
    pub lapses: u32,
    pub due_at: DateTime<Utc>,
    pub last_reviewed_at: Option<DateTime<Utc>>,
}

impl ReviewState {
    pub const MIN_EASE: f64 = 1.30;
    pub const DEFAULT_EASE: f64 = 2.50;

    /// A brand-new card, due immediately.
    #[must_use]
    pub fn new(now: DateTime<Utc>) -> Self {
        Self {
            ease_factor: Self::DEFAULT_EASE,
            interval_days: 0,
            repetitions: 0,
            lapses: 0,
            due_at: now,
            last_reviewed_at: None,
        }
    }

    #[must_use]
    pub fn is_due(&self, now: DateTime<Utc>) -> bool {
        self.due_at <= now
    }
}

/// Applies one review and returns the next state.
///
/// Classic SM-2: a failing grade (quality < 3) resets the repetition count and
/// schedules the card for the next day, incrementing the lapse count. A passing
/// grade grows the interval by the ease factor, with 1 and 6 day first steps.
#[must_use]
pub fn apply_sm2(state: &ReviewState, grade: ReviewGrade, now: DateTime<Utc>) -> ReviewState {
    let quality = f64::from(grade.sm2_quality());

    // EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), clamped.
    let ease_delta = 0.1 - (5.0 - quality) * (0.08 + (5.0 - quality) * 0.02);
    let ease_factor = (state.ease_factor + ease_delta).max(ReviewState::MIN_EASE);

    if grade == ReviewGrade::Again {
        return ReviewState {
            ease_factor,
            interval_days: 1,
            repetitions: 0,
            lapses: state.lapses + 1,
            due_at: now + Duration::days(1),
            last_reviewed_at: Some(now),
        };
    }

    let repetitions = state.repetitions + 1;
    let interval_days = match repetitions {
        1 => 1,
        2 => 6,
        _ => {
            let grown = f64::from(state.interval_days.max(1)) * ease_factor;
            u32::try_from(grown.round() as u64)
                .unwrap_or(u32::MAX)
                .clamp(1, 3650)
        }
    };

    ReviewState {
        ease_factor,
        interval_days,
        repetitions,
        lapses: state.lapses,
        due_at: now + Duration::days(i64::from(interval_days)),
        last_reviewed_at: Some(now),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t0() -> DateTime<Utc> {
        DateTime::from_timestamp(1_800_000_000, 0).unwrap()
    }

    #[test]
    fn new_card_is_due() {
        assert!(ReviewState::new(t0()).is_due(t0()));
    }

    #[test]
    fn first_good_review_is_one_day_then_six() {
        let s0 = ReviewState::new(t0());
        let s1 = apply_sm2(&s0, ReviewGrade::Good, t0());
        assert_eq!(s1.interval_days, 1);
        assert_eq!(s1.repetitions, 1);

        let s2 = apply_sm2(&s1, ReviewGrade::Good, t0() + Duration::days(1));
        assert_eq!(s2.interval_days, 6);
        assert_eq!(s2.repetitions, 2);
    }

    #[test]
    fn failing_resets_repetitions_and_counts_lapse() {
        let s = ReviewState {
            repetitions: 4,
            interval_days: 20,
            ..ReviewState::new(t0())
        };
        let failed = apply_sm2(&s, ReviewGrade::Again, t0());
        assert_eq!(failed.repetitions, 0);
        assert_eq!(failed.interval_days, 1);
        assert_eq!(failed.lapses, 1);
    }

    #[test]
    fn ease_never_below_floor() {
        let mut s = ReviewState::new(t0());
        for _ in 0..30 {
            s = apply_sm2(&s, ReviewGrade::Again, t0());
        }
        assert!(s.ease_factor >= ReviewState::MIN_EASE);
    }

    #[test]
    fn higher_grades_grow_interval_faster() {
        let base = ReviewState {
            repetitions: 3,
            interval_days: 10,
            ..ReviewState::new(t0())
        };
        let hard = apply_sm2(&base, ReviewGrade::Hard, t0());
        let good = apply_sm2(&base, ReviewGrade::Good, t0());
        let easy = apply_sm2(&base, ReviewGrade::Easy, t0());
        assert!(hard.interval_days <= good.interval_days);
        assert!(good.interval_days <= easy.interval_days);
    }

    #[test]
    fn interval_is_capped() {
        let s = ReviewState {
            repetitions: 9,
            interval_days: 3600,
            ease_factor: 3.0,
            ..ReviewState::new(t0())
        };
        assert_eq!(apply_sm2(&s, ReviewGrade::Easy, t0()).interval_days, 3650);
    }
}
