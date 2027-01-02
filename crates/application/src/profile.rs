//! Profile and learner-preference use cases.

use std::str::FromStr as _;
use std::sync::Arc;

use chrono_tz::Tz;
use lingua_domain::DomainError;
use uuid::Uuid;

use crate::clock::Clock;
use crate::error::AppError;
use crate::ports::{ProfileRepository, ProfileRow, ProfileUpdate};

#[derive(Clone)]
pub struct ProfileDeps {
    pub profiles: Arc<dyn ProfileRepository>,
    pub clock: Arc<dyn Clock>,
}

/// Editable profile fields as submitted by a client. Validation happens here,
/// before anything reaches the database constraints.
#[derive(Debug, Clone)]
pub struct ProfileInput {
    pub display_name: String,
    pub bio: Option<String>,
    pub country_code: Option<String>,
    pub birth_year: Option<i32>,
    pub timezone: String,
    pub daily_goal_minutes: u16,
    pub new_cards_per_day: u16,
    pub review_cards_per_day: u16,
    pub ui_locale: String,
    pub theme: String,
    pub reduced_motion: bool,
    pub audio_autoplay: bool,
    pub show_romanization: bool,
}

pub async fn get_profile(deps: &ProfileDeps, user_id: Uuid) -> Result<ProfileRow, AppError> {
    deps.profiles
        .get(user_id)
        .await?
        .ok_or_else(|| AppError::Domain(DomainError::NotFound("profile".to_owned())))
}

pub async fn update_profile(
    deps: &ProfileDeps,
    user_id: Uuid,
    input: ProfileInput,
) -> Result<ProfileRow, AppError> {
    let display_name = input.display_name.trim();
    if display_name.is_empty() {
        return Err(validation("display_name", "must not be empty"));
    }
    if display_name.chars().count() > 80 {
        return Err(validation("display_name", "must be at most 80 characters"));
    }

    let bio = input
        .bio
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty());
    if let Some(text) = &bio
        && text.chars().count() > 1000
    {
        return Err(validation("bio", "must be at most 1000 characters"));
    }

    let country_code = input
        .country_code
        .map(|value| value.trim().to_ascii_uppercase())
        .filter(|value| !value.is_empty());
    if let Some(code) = &country_code
        && (code.len() != 2 || !code.chars().all(|ch| ch.is_ascii_uppercase()))
    {
        return Err(validation(
            "country_code",
            "must be a two-letter ISO country code",
        ));
    }

    if let Some(year) = input.birth_year
        && !(1900..=2100).contains(&year)
    {
        return Err(validation("birth_year", "must be between 1900 and 2100"));
    }

    let timezone = input.timezone.trim();
    if Tz::from_str(timezone).is_err() {
        return Err(validation("timezone", "must be a valid IANA timezone"));
    }
    if timezone.len() > 64 {
        return Err(validation("timezone", "must be at most 64 characters"));
    }

    if !(5..=240).contains(&input.daily_goal_minutes) {
        return Err(validation(
            "daily_goal_minutes",
            "must be between 5 and 240",
        ));
    }
    if input.new_cards_per_day > 500 {
        return Err(validation("new_cards_per_day", "must be between 0 and 500"));
    }
    if input.review_cards_per_day > 1000 {
        return Err(validation(
            "review_cards_per_day",
            "must be between 0 and 1000",
        ));
    }

    let locale = input.ui_locale.trim();
    if !is_valid_locale(locale) {
        return Err(validation(
            "ui_locale",
            "must be a locale such as id or en-US",
        ));
    }
    let theme = input.theme.trim();
    if !matches!(theme, "system" | "light" | "dark") {
        return Err(validation("theme", "must be system, light or dark"));
    }

    let update = ProfileUpdate {
        display_name: display_name.to_owned(),
        bio,
        country_code,
        birth_year: input.birth_year,
        timezone: timezone.to_owned(),
        daily_goal_minutes: input.daily_goal_minutes,
        new_cards_per_day: input.new_cards_per_day,
        review_cards_per_day: input.review_cards_per_day,
        ui_locale: locale.to_owned(),
        theme: theme.to_owned(),
        reduced_motion: input.reduced_motion,
        audio_autoplay: input.audio_autoplay,
        show_romanization: input.show_romanization,
    };
    deps.profiles
        .update(user_id, update)
        .await?
        .ok_or_else(|| AppError::Domain(DomainError::NotFound("profile".to_owned())))
}

fn is_valid_locale(locale: &str) -> bool {
    let mut parts = locale.split('-');
    let Some(language) = parts.next() else {
        return false;
    };
    if language.len() != 2 || !language.chars().all(|c| c.is_ascii_lowercase()) {
        return false;
    }
    match parts.next() {
        None => parts.next().is_none(),
        Some(region) => {
            region.len() == 2
                && region.chars().all(|c| c.is_ascii_uppercase())
                && parts.next().is_none()
        }
    }
}

fn validation(field: &'static str, message: &'static str) -> AppError {
    AppError::Domain(DomainError::Validation { field, message })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn locale_shape_matches_database_constraint() {
        assert!(is_valid_locale("id"));
        assert!(is_valid_locale("en-US"));
        assert!(!is_valid_locale("ID"));
        assert!(!is_valid_locale("en_US"));
        assert!(!is_valid_locale("eng"));
        assert!(!is_valid_locale("en-USA"));
    }
}
