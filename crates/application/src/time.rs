//! Calendar helpers shared by learning and review use cases.
//!
//! Days are delimited by midnight in the learner's IANA timezone (PRD §8.2).
//! When a timezone is missing or invalid we fall back to UTC instead of
//! failing the request, because activity reporting must stay readable.

use std::str::FromStr as _;

use chrono::{DateTime, NaiveDate, TimeZone as _, Utc};
use chrono_tz::Tz;

/// Returns `(local_date, utc_instant_of_local_midnight)` for `now` in
/// `timezone`.
#[must_use]
pub fn local_day(now: DateTime<Utc>, timezone: &str) -> (NaiveDate, DateTime<Utc>) {
    let tz = Tz::from_str(timezone.trim()).unwrap_or(Tz::UTC);
    let local_date = now.with_timezone(&tz).date_naive();
    let midnight = local_date
        .and_hms_opt(0, 0, 0)
        .and_then(|naive| tz.from_local_datetime(&naive).earliest())
        .map(|dt| dt.with_timezone(&Utc))
        // A DST jump can skip midnight in a few zones; 01:00 local is then
        // the first instant of that calendar day.
        .or_else(|| {
            local_date
                .and_hms_opt(1, 0, 0)
                .and_then(|naive| tz.from_local_datetime(&naive).earliest())
                .map(|dt| dt.with_timezone(&Utc))
        })
        .unwrap_or(now);
    (local_date, midnight)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jakarta_midnight_is_previous_utc_day_17h() {
        // 2027-01-15 20:00 UTC = 2027-01-16 03:00 WIB.
        let now = DateTime::from_timestamp(1_800_043_200, 0).unwrap();
        let (date, start) = local_day(now, "Asia/Jakarta");
        assert_eq!(date, NaiveDate::from_ymd_opt(2027, 1, 16).unwrap());
        // Local midnight 2027-01-16 00:00 UTC+7 = 2027-01-15 17:00 UTC.
        assert_eq!(start, DateTime::from_timestamp(1_800_032_400, 0).unwrap());
    }

    #[test]
    fn unknown_timezone_falls_back_to_utc() {
        let now = DateTime::from_timestamp(1_800_000_000, 0).unwrap();
        let (date, start) = local_day(now, "Mars/Olympus");
        assert_eq!(date, now.date_naive());
        assert_eq!(start.date_naive(), now.date_naive());
        assert_eq!(start.time(), chrono::NaiveTime::MIN);
    }
}
