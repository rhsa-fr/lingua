//! Content context: lessons, exercises and their typed configuration.

use uuid::Uuid;

use crate::error::DomainError;

/// Kinds of exercise the engine knows how to evaluate.
///
/// New variants are added together with their config type *and* a database
/// migration updating `ck_exercises__exercise_type`; a variant without both is
/// unreachable by design.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ExerciseType {
    MultipleChoice,
    Translate,
    FillBlank,
    ListenSelect,
    SpeakRepeat,
    MatchPairs,
    OrderTokens,
    TypeAnswer,
}

impl ExerciseType {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::MultipleChoice => "multiple_choice",
            Self::Translate => "translate",
            Self::FillBlank => "fill_blank",
            Self::ListenSelect => "listen_select",
            Self::SpeakRepeat => "speak_repeat",
            Self::MatchPairs => "match_pairs",
            Self::OrderTokens => "order_tokens",
            Self::TypeAnswer => "type_answer",
        }
    }

    /// Whether the answer is graded automatically from text/option input.
    /// Speaking exercises are recorded but not auto-scored until a speech
    /// provider is integrated, so they never award points on their own.
    #[must_use]
    pub fn is_auto_gradable(self) -> bool {
        !matches!(self, Self::SpeakRepeat)
    }
}

/// A single option of a choice-based exercise.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExerciseOption {
    pub id: Uuid,
    pub label: String,
    pub option_value: String,
    pub is_correct: bool,
    pub sort_order: i32,
}

/// The answer-bearing configuration of a choice-based exercise.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChoiceExercise {
    prompt: String,
    options: Vec<ExerciseOption>,
}

impl ChoiceExercise {
    /// Builds a choice exercise, enforcing the structural rule that a choice
    /// question has between two and eight options and exactly one correct one.
    pub fn new(prompt: &str, options: Vec<ExerciseOption>) -> Result<Self, DomainError> {
        if prompt.trim().is_empty() {
            return Err(DomainError::MissingField {
                field: "exercise.prompt",
            });
        }
        if !(2..=8).contains(&options.len()) {
            return Err(DomainError::Validation {
                field: "exercise.options",
                message: "a choice exercise needs 2 to 8 options",
            });
        }
        let correct = options.iter().filter(|o| o.is_correct).count();
        if correct != 1 {
            return Err(DomainError::Invariant(format!(
                "a choice exercise needs exactly one correct option, found {correct}"
            )));
        }
        if options.iter().any(|o| o.label.trim().is_empty()) {
            return Err(DomainError::Validation {
                field: "exercise.options.label",
                message: "option labels must not be blank",
            });
        }
        Ok(Self {
            prompt: prompt.trim().to_owned(),
            options,
        })
    }

    #[must_use]
    pub fn prompt(&self) -> &str {
        &self.prompt
    }

    /// Public view safe to send to a client: correctness flags stripped.
    #[must_use]
    pub fn public_options(&self) -> Vec<PublicOption> {
        self.options
            .iter()
            .map(|o| PublicOption {
                id: o.id,
                label: o.label.clone(),
                sort_order: o.sort_order,
            })
            .collect()
    }

    fn correct_option_id(&self) -> Option<Uuid> {
        self.options.iter().find(|o| o.is_correct).map(|o| o.id)
    }

    /// Grades a selected option id. Returns an `Evaluation`, never exposing
    /// which option was correct until the grader decides to reveal it.
    #[must_use]
    pub fn evaluate(&self, selected: Uuid) -> Evaluation {
        let Some(correct) = self.correct_option_id() else {
            // Unreachable by construction of `new`, but the type system does
            // not encode the "exactly one correct" invariant.
            return Evaluation::incorrect(None);
        };
        Evaluation {
            is_correct: selected == correct,
            correct_option_id: Some(correct),
        }
    }
}

/// Option shape sent to clients (no `is_correct`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PublicOption {
    pub id: Uuid,
    pub label: String,
    pub sort_order: i32,
}

/// Result of grading one answer.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Evaluation {
    pub is_correct: bool,
    /// Filled only when feedback may reveal the answer.
    pub correct_option_id: Option<Uuid>,
}

impl Evaluation {
    #[must_use]
    pub fn incorrect(correct_option_id: Option<Uuid>) -> Self {
        Self {
            is_correct: false,
            correct_option_id,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn option(correct: bool) -> ExerciseOption {
        ExerciseOption {
            id: Uuid::now_v7(),
            label: "label".into(),
            option_value: "v".into(),
            is_correct: correct,
            sort_order: 0,
        }
    }

    #[test]
    fn choice_requires_exactly_one_correct() {
        let none = ChoiceExercise::new("p", vec![option(false), option(false)]);
        assert!(none.is_err());
        let two = ChoiceExercise::new("p", vec![option(true), option(true)]);
        assert!(two.is_err());
        let ok = ChoiceExercise::new("p", vec![option(true), option(false)]);
        assert!(ok.is_ok());
    }

    #[test]
    fn choice_requires_two_to_eight_options() {
        assert!(ChoiceExercise::new("p", vec![option(true)]).is_err());
        let nine: Vec<_> = std::iter::once(option(true))
            .chain(std::iter::repeat_with(|| option(false)).take(8))
            .collect();
        assert!(ChoiceExercise::new("p", nine).is_err());
    }

    #[test]
    fn public_options_never_carry_correctness() {
        let ex = ChoiceExercise::new("p", vec![option(true), option(false)]).unwrap();
        let public = ex.public_options();
        assert_eq!(public.len(), 2);
        // Compile-time guarantee: PublicOption has no is_correct field.
        let _ = PublicOption {
            id: public[0].id,
            label: public[0].label.clone(),
            sort_order: 0,
        };
    }

    #[test]
    fn evaluate_selects_correct_option() {
        let right = option(true);
        let wrong = option(false);
        let (right_id, wrong_id) = (right.id, wrong.id);
        let ex = ChoiceExercise::new("p", vec![right, wrong]).unwrap();
        assert!(ex.evaluate(right_id).is_correct);
        let eval = ex.evaluate(wrong_id);
        assert!(!eval.is_correct);
        assert_eq!(eval.correct_option_id, Some(right_id));
    }

    #[test]
    fn speak_repeat_is_not_auto_gradable() {
        assert!(!ExerciseType::SpeakRepeat.is_auto_gradable());
        assert!(ExerciseType::MultipleChoice.is_auto_gradable());
    }
}
