//! Stateless answer evaluation for the exercise types the engine supports.
//!
//! Grading is server-side only: clients receive prompts and options, never the
//! correct answer, so every rule here assumes the answer is untrusted input.

use serde::{Deserialize, Serialize};

/// The answer payload a client submits, tagged by exercise type.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", content = "value", rename_all = "snake_case")]
pub enum SubmittedAnswer {
    /// One selected option, by id.
    Choice(String),
    /// Free text, typed by the learner.
    Text(String),
    /// Sequence of token ids (word ordering / sentence construction).
    Tokens(Vec<String>),
    /// Pairs of (left, right) ids, in any order.
    Pairs(Vec<(String, String)>),
    /// Recorded audio upload key; never auto-scored without a speech provider.
    Audio(String),
}

/// What the server knows about one exercise while grading.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GradingKey {
    /// Correct option id, for choice-style exercises.
    pub correct_option: Option<String>,
    /// Accepted textual answers (already normalized at authoring time).
    pub accepted_texts: Vec<String>,
    /// Correct token id sequence.
    pub correct_tokens: Vec<String>,
    /// Correct pair set.
    pub correct_pairs: Vec<(String, String)>,
    /// Whether the exchange rate of this item counts toward the score.
    pub gradable: bool,
}

/// Outcome of grading, including feedback safe to show the learner.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GradedAnswer {
    pub is_correct: bool,
    /// Fraction of the item's points earned, 0..=100.
    pub awarded_percent: u8,
    /// Revealed only after grading (never in the prompt).
    pub feedback: Feedback,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Feedback {
    Correct,
    Incorrect,
    /// Partially correct (e.g. three of four pairs matched).
    Partial {
        matched: u32,
        total: u32,
    },
    /// Speaking exercise: recorded but not evaluated automatically.
    Recorded,
}

/// Normalizes free text for comparison: Unicode NFC, trimmed, case-folded,
/// collapsed internal whitespace, and punctuation stripped only where the
/// language's authoring rules say so. Keep this conservative: over-eager
/// normalization would accept wrong answers.
#[must_use]
pub fn normalize_text(input: &str) -> String {
    use unicode_normalization::UnicodeNormalization;
    input
        .nfc()
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// Evaluates one answer against its key.
#[must_use]
pub fn grade(key: &GradingKey, answer: &SubmittedAnswer) -> GradedAnswer {
    if !key.gradable {
        return GradedAnswer {
            is_correct: false,
            awarded_percent: 0,
            feedback: Feedback::Recorded,
        };
    }
    match answer {
        SubmittedAnswer::Choice(selected) => {
            let correct = key.correct_option.as_deref() == Some(selected.as_str());
            GradedAnswer {
                is_correct: correct,
                awarded_percent: if correct { 100 } else { 0 },
                feedback: if correct {
                    Feedback::Correct
                } else {
                    Feedback::Incorrect
                },
            }
        }
        SubmittedAnswer::Text(text) => {
            let normalized = normalize_text(text);
            let correct = key
                .accepted_texts
                .iter()
                .map(|accepted| normalize_text(accepted))
                .any(|accepted| accepted == normalized);
            GradedAnswer {
                is_correct: correct,
                awarded_percent: if correct { 100 } else { 0 },
                feedback: if correct {
                    Feedback::Correct
                } else {
                    Feedback::Incorrect
                },
            }
        }
        SubmittedAnswer::Tokens(tokens) => {
            let correct = tokens == &key.correct_tokens;
            GradedAnswer {
                is_correct: correct,
                awarded_percent: if correct { 100 } else { 0 },
                feedback: if correct {
                    Feedback::Correct
                } else {
                    Feedback::Incorrect
                },
            }
        }
        SubmittedAnswer::Pairs(pairs) => {
            let total = u32::try_from(key.correct_pairs.len()).unwrap_or(0);
            // Deduplicate submitted pairs so repeating the same correct pair
            // can never push the score above 100% or fake a full match.
            let mut seen = std::collections::HashSet::new();
            let matched = pairs
                .iter()
                .filter(|pair| seen.insert(*pair) && key.correct_pairs.contains(pair))
                .count();
            let matched_u32 = u32::try_from(matched).unwrap_or(0).min(total);
            let percent = if total == 0 {
                0
            } else {
                u8::try_from((u64::from(matched_u32) * 100 / u64::from(total)).min(100))
                    .unwrap_or(100)
            };
            GradedAnswer {
                is_correct: total > 0 && matched_u32 == total,
                awarded_percent: percent,
                feedback: Feedback::Partial {
                    matched: matched_u32,
                    total,
                },
            }
        }
        SubmittedAnswer::Audio(_) => GradedAnswer {
            is_correct: false,
            awarded_percent: 0,
            feedback: Feedback::Recorded,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn key() -> GradingKey {
        GradingKey {
            correct_option: Some("opt-2".into()),
            accepted_texts: vec!["Halo dunia".into()],
            correct_tokens: vec!["saya".into(), "makan".into(), "nasi".into()],
            correct_pairs: vec![("a".into(), "1".into()), ("b".into(), "2".into())],
            gradable: true,
        }
    }

    #[test]
    fn choice_is_binary() {
        assert!(grade(&key(), &SubmittedAnswer::Choice("opt-2".into())).is_correct);
        assert!(!grade(&key(), &SubmittedAnswer::Choice("opt-1".into())).is_correct);
    }

    #[test]
    fn text_matching_is_normalized_not_forgiving_of_wrong_words() {
        let k = key();
        assert!(grade(&k, &SubmittedAnswer::Text("  HALO   dunia ".into())).is_correct);
        assert!(!grade(&k, &SubmittedAnswer::Text("Halo semesta".into())).is_correct);
    }

    #[test]
    fn token_order_matters() {
        let k = key();
        let right = SubmittedAnswer::Tokens(vec!["saya".into(), "makan".into(), "nasi".into()]);
        let wrong = SubmittedAnswer::Tokens(vec!["makan".into(), "saya".into(), "nasi".into()]);
        assert!(grade(&k, &right).is_correct);
        assert!(!grade(&k, &wrong).is_correct);
    }

    #[test]
    fn pairs_award_partial_credit() {
        let k = key();
        let half = SubmittedAnswer::Pairs(vec![("a".into(), "1".into()), ("b".into(), "3".into())]);
        let graded = grade(&k, &half);
        assert!(!graded.is_correct);
        assert_eq!(graded.awarded_percent, 50);
        assert_eq!(
            graded.feedback,
            Feedback::Partial {
                matched: 1,
                total: 2
            }
        );
    }

    #[test]
    fn duplicate_pairs_do_not_inflate_the_score() {
        let k = key();
        let repeated = SubmittedAnswer::Pairs(vec![
            ("a".into(), "1".into()),
            ("a".into(), "1".into()),
            ("a".into(), "1".into()),
        ]);
        let graded = grade(&k, &repeated);
        assert!(!graded.is_correct);
        assert_eq!(graded.awarded_percent, 50);
    }

    #[test]
    fn ungradable_items_never_award_points() {
        let k = GradingKey {
            gradable: false,
            ..key()
        };
        let graded = grade(&k, &SubmittedAnswer::Choice("opt-2".into()));
        assert!(!graded.is_correct);
        assert_eq!(graded.awarded_percent, 0);
        assert_eq!(graded.feedback, Feedback::Recorded);
    }

    #[test]
    fn audio_is_recorded_but_not_scored() {
        let graded = grade(&key(), &SubmittedAnswer::Audio("uploads/rec-1.webm".into()));
        assert_eq!(graded.feedback, Feedback::Recorded);
        assert!(!graded.is_correct);
    }
}
