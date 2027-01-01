//! Small, validated value types shared across bounded contexts.

use std::fmt;

use crate::error::DomainError;

/// A normalized email address.
///
/// The stored value is trimmed and lowercased exactly once, here, so every
/// comparison (unique constraint, login lookup) is trivially consistent. The
/// database *also* enforces the normalized form via a generated column; this
/// type guarantees the application never even builds a mismatched value.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Email(String);

impl Email {
    const MAX_LEN: usize = 320;

    pub fn parse(raw: &str) -> Result<Self, DomainError> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Err(DomainError::Validation {
                field: "email",
                message: "email is required",
            });
        }
        if trimmed.len() > Self::MAX_LEN {
            return Err(DomainError::Validation {
                field: "email",
                message: "email is too long",
            });
        }
        let (local, domain) = trimmed.split_once('@').ok_or(DomainError::Validation {
            field: "email",
            message: "email must contain @",
        })?;
        if local.is_empty() || domain.is_empty() || !domain.contains('.') {
            return Err(DomainError::Validation {
                field: "email",
                message: "email must be of the form local@domain.tld",
            });
        }
        if trimmed.chars().any(char::is_whitespace) {
            return Err(DomainError::Validation {
                field: "email",
                message: "email must not contain whitespace",
            });
        }
        Ok(Self(trimmed.to_lowercase()))
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Email {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

/// Percentage stored as integer basis points: `0..=10_000` == `0.00%..=100.00%`.
///
/// Integer arithmetic avoids floating-point drift in aggregation and
/// comparison, which matters because these values are persisted and compared
/// across the API and the database (`progress_basis_points`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct BasisPoints(u32);

impl BasisPoints {
    pub const MAX: u32 = 10_000;

    pub fn new(value: u32) -> Result<Self, DomainError> {
        if value > Self::MAX {
            return Err(DomainError::OutOfRange {
                field: "basis_points",
                min: 0,
                max: i64::from(Self::MAX),
            });
        }
        Ok(Self(value))
    }

    /// Computes `numerator / denominator` rounded to the nearest basis point,
    /// saturating at 100%. A zero denominator yields 0% (nothing to progress).
    #[must_use]
    pub fn ratio(numerator: u32, denominator: u32) -> Self {
        if denominator == 0 {
            return Self(0);
        }
        let scaled = u64::from(numerator) * u64::from(Self::MAX) * 2 + u64::from(denominator);
        let rounded = scaled / (u64::from(denominator) * 2);
        Self(u32::try_from(rounded.min(u64::from(Self::MAX))).unwrap_or(Self::MAX))
    }

    #[must_use]
    pub fn value(self) -> u32 {
        self.0
    }

    /// Human-readable percentage with two decimals, e.g. `"42.50%"`.
    #[must_use]
    pub fn as_percent(self) -> f64 {
        f64::from(self.0) / 100.0
    }
}

impl fmt::Display for BasisPoints {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{:.2}%", self.as_percent())
    }
}

/// URL-safe slug: lowercase alphanumerics separated by single hyphens.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Slug(String);

impl Slug {
    pub fn parse(raw: &str) -> Result<Self, DomainError> {
        let value = raw.trim();
        let valid = !value.is_empty()
            && value.len() <= 160
            && value.split('-').all(|segment| {
                !segment.is_empty()
                    && segment
                        .chars()
                        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
            });
        if !valid {
            return Err(DomainError::Validation {
                field: "slug",
                message: "slug must be lowercase alphanumeric words separated by single hyphens",
            });
        }
        Ok(Self(value.to_owned()))
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Slug {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn email_is_trimmed_and_lowercased() {
        let email = Email::parse("  Budi@Example.COM ").unwrap();
        assert_eq!(email.as_str(), "budi@example.com");
    }

    #[test]
    fn email_rejects_missing_domain_dot() {
        assert!(Email::parse("budi@localhost").is_err());
        assert!(Email::parse("no-at-sign").is_err());
        assert!(Email::parse("  ").is_err());
    }

    #[test]
    fn basis_points_ratio_is_rounded_and_capped() {
        assert_eq!(BasisPoints::ratio(1, 3).value(), 3_333);
        assert_eq!(BasisPoints::ratio(2, 3).value(), 6_667);
        assert_eq!(BasisPoints::ratio(15, 10).value(), 10_000);
        assert_eq!(BasisPoints::ratio(0, 0).value(), 0);
        assert_eq!(BasisPoints::ratio(0, 5).value(), 0);
    }

    #[test]
    fn basis_points_rejects_out_of_range() {
        assert!(BasisPoints::new(10_001).is_err());
        assert!(BasisPoints::new(10_000).is_ok());
    }

    #[test]
    fn slug_validation() {
        assert!(Slug::parse("bahasa-jepang-a1").is_ok());
        assert!(Slug::parse("Bahasa-Jepang").is_err());
        assert!(Slug::parse("double--hyphen").is_err());
        assert!(Slug::parse("-leading").is_err());
    }
}
