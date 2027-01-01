//! Locale parsing and calendar formatting.
//!
//! Strict parsing is deliberate: an accepted-but-unknown tag silently renders
//! an English or `????` placeholder far from the caller that made the mistake.

use std::fmt;

use chrono::Datelike;

/// An ISO-style language tag such as `id`, `pt-BR` or `zh-Hant`.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Locale(String);

impl Locale {
    /// Parses and normalizes a tag (`_` separators become `-`).
    ///
    /// Accepted shapes: a 2–3 letter language, optionally followed by one
    /// subtag of 2 letters (region) or 4 letters (script). Input case is
    /// tolerated; output follows BCP-47 convention — lowercase language,
    /// titlecase script, uppercase region. Anything else is rejected rather
    /// than guessed.
    pub fn parse(raw: &str) -> Result<Self, LocaleError> {
        let normalized = raw.trim().replace('_', "-");
        if normalized.is_empty() {
            return Err(LocaleError::Empty);
        }
        let mut parts = normalized.split('-');
        let language = parts.next().unwrap_or_default();
        let language_ok =
            (2..=3).contains(&language.len()) && language.chars().all(|c| c.is_ascii_alphabetic());
        let rest: Vec<&str> = parts.collect();
        let rest_ok = rest.len() <= 1
            && rest.first().is_none_or(|part| {
                part.chars().all(|c| c.is_ascii_alphabetic())
                    && (part.len() == 2 || part.len() == 4)
            });
        if !(language_ok && rest_ok) {
            return Err(LocaleError::Malformed(normalized));
        }
        let mut canonical = language.to_ascii_lowercase();
        if let Some(subtag) = rest.first() {
            canonical.push('-');
            if subtag.len() == 2 {
                canonical.push_str(&subtag.to_ascii_uppercase());
            } else {
                let mut chars = subtag.chars();
                if let Some(first) = chars.next() {
                    canonical.push(first.to_ascii_uppercase());
                }
                canonical.push_str(&chars.as_str().to_ascii_lowercase());
            }
        }
        Ok(Self(canonical))
    }

    /// Primary language subtag (`id` of `id-ID`).
    #[must_use]
    pub fn language(&self) -> &str {
        self.0.split('-').next().unwrap_or_default()
    }

    /// Region subtag, if any (`ID` of `id-ID`).
    #[must_use]
    pub fn region(&self) -> Option<&str> {
        self.0.split('-').nth(1)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Locale {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl Default for Locale {
    fn default() -> Self {
        Self("id".to_owned())
    }
}

/// Two distinct error modes so callers can distinguish "not supplied" from
/// "supplied but garbage".
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum LocaleError {
    #[error("empty locale tag")]
    Empty,
    #[error("malformed locale tag `{0}`")]
    Malformed(String),
}

/// Calendar convention used by the renderer.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CalendarSystem {
    Gregorian,
}

impl CalendarSystem {
    #[must_use]
    pub fn for_locale(_locale: &Locale) -> Self {
        Self::Gregorian
    }
}

/// Common date layouts shown in the UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DateStyle {
    /// `8 Desember 2026`
    Long,
    /// `08/12`
    Short,
    /// `08/12/2026`
    Numeric,
}

/// Formats a date with the conventions of `locale`.
///
/// The month table below covers the set of UI locales actually shipped; the
/// value is a documented subset of CLDR, not a claim of full ICU parity.
#[must_use]
pub fn format_date(date: chrono::NaiveDate, locale: &Locale, style: DateStyle) -> String {
    let _ = CalendarSystem::for_locale(locale);
    match style {
        DateStyle::Long => format!(
            "{} {} {}",
            date.day(),
            month_name(date.month(), locale.language()),
            date.format("%Y")
        ),
        DateStyle::Short => date.format("%d/%m").to_string(),
        DateStyle::Numeric => date.format("%d/%m/%Y").to_string(),
    }
}

const ID_MONTHS: [&str; 12] = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
];

const EN_MONTHS: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

fn month_name(month: u32, language: &str) -> &'static str {
    let Some(index) = month.checked_sub(1) else {
        return "";
    };
    if index >= 12 {
        return "";
    }
    let table = if language == "en" {
        EN_MONTHS
    } else {
        ID_MONTHS
    };
    table[index as usize]
}

/// A date paired with the locale used to render it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalDate {
    pub date: chrono::NaiveDate,
    pub locale: Locale,
}

impl LocalDate {
    #[must_use]
    pub fn format(&self, style: DateStyle) -> String {
        format_date(self.date, &self.locale, style)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::NaiveDate;

    #[test]
    fn parses_and_normalizes_underscores() {
        assert_eq!(Locale::parse("pt_br").unwrap().as_str(), "pt-BR");
        assert_eq!(Locale::parse(" zh-Hant ").unwrap().as_str(), "zh-Hant");
        assert!(Locale::parse("e").is_err());
        assert!(Locale::parse("").is_err());
        assert!(Locale::parse("zh-").is_err());
        assert!(Locale::parse("zh-Hant-TW").is_err(), "one subtag at most");
    }

    #[test]
    fn case_is_canonicalized_not_rejected() {
        assert_eq!(Locale::parse("ID_id").unwrap().as_str(), "id-ID");
        assert_eq!(Locale::parse("ZH-hant").unwrap().as_str(), "zh-Hant");
        assert_eq!(Locale::parse("EN").unwrap().as_str(), "en");
    }

    #[test]
    fn region_is_exposed_only_when_present() {
        assert_eq!(Locale::parse("id").unwrap().region(), None);
        assert_eq!(Locale::parse("pt-BR").unwrap().region(), Some("BR"));
    }

    #[test]
    fn empty_input_is_reported_specially() {
        assert_eq!(Locale::parse("   ").unwrap_err(), LocaleError::Empty);
    }

    #[test]
    fn month_names_follow_the_locale() {
        let date = NaiveDate::from_ymd_opt(2026, 12, 8).unwrap();
        let id = Locale::parse("id").unwrap();
        let en = Locale::parse("en").unwrap();
        assert!(format_date(date, &id, DateStyle::Long).contains("Desember"));
        assert!(format_date(date, &en, DateStyle::Long).contains("December"));
        assert_eq!(format_date(date, &id, DateStyle::Short), "08/12");
        assert_eq!(format_date(date, &id, DateStyle::Numeric), "08/12/2026");
    }
}
