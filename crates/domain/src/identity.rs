//! Identity context: users, profiles, sessions, refresh-token families.

use chrono::{DateTime, Utc};
use uuid::Uuid;

use crate::error::DomainError;
use crate::value::Email;

/// Account lifecycle state, mirroring the `users.status` check constraint.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UserStatus {
    PendingVerification,
    Active,
    Suspended,
    Deleted,
}

impl UserStatus {
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::PendingVerification => "pending_verification",
            Self::Active => "active",
            Self::Suspended => "suspended",
            Self::Deleted => "deleted",
        }
    }

    /// Only a verified, unsuspended account may authenticate and learn.
    #[must_use]
    pub fn can_authenticate(self) -> bool {
        matches!(self, Self::Active)
    }
}

/// A registered account.
#[derive(Debug, Clone)]
pub struct User {
    id: Uuid,
    email: Email,
    status: UserStatus,
    email_verified_at: Option<DateTime<Utc>>,
    failed_login_count: u16,
    locked_until: Option<DateTime<Utc>>,
    created_at: DateTime<Utc>,
    deleted_at: Option<DateTime<Utc>>,
}

impl User {
    /// Builds a freshly registered user, pending email verification.
    #[must_use]
    pub fn new(id: Uuid, email: Email, now: DateTime<Utc>) -> Self {
        Self {
            id,
            email,
            status: UserStatus::PendingVerification,
            email_verified_at: None,
            failed_login_count: 0,
            locked_until: None,
            created_at: now,
            deleted_at: None,
        }
    }

    /// Rehydrates a user from persisted state. Callers pass rows straight from
    /// the database; consistency is guaranteed by the DB constraints.
    #[allow(clippy::too_many_arguments)]
    pub fn restore(
        id: Uuid,
        email: Email,
        status: UserStatus,
        email_verified_at: Option<DateTime<Utc>>,
        failed_login_count: u16,
        locked_until: Option<DateTime<Utc>>,
        created_at: DateTime<Utc>,
        deleted_at: Option<DateTime<Utc>>,
    ) -> Result<Self, DomainError> {
        if status == UserStatus::Active && email_verified_at.is_none() {
            return Err(DomainError::Invariant(
                "an active user must have a verified email".into(),
            ));
        }
        if (deleted_at.is_some()) != (status == UserStatus::Deleted) {
            return Err(DomainError::Invariant(
                "deleted_at must be set exactly when status is deleted".into(),
            ));
        }
        Ok(Self {
            id,
            email,
            status,
            email_verified_at,
            failed_login_count,
            locked_until,
            created_at,
            deleted_at,
        })
    }

    #[must_use]
    pub fn id(&self) -> Uuid {
        self.id
    }

    #[must_use]
    pub fn email(&self) -> &Email {
        &self.email
    }

    #[must_use]
    pub fn status(&self) -> UserStatus {
        self.status
    }

    #[must_use]
    pub fn created_at(&self) -> DateTime<Utc> {
        self.created_at
    }

    #[must_use]
    pub fn email_verified_at(&self) -> Option<DateTime<Utc>> {
        self.email_verified_at
    }

    #[must_use]
    pub fn failed_login_count(&self) -> u16 {
        self.failed_login_count
    }

    #[must_use]
    pub fn locked_until(&self) -> Option<DateTime<Utc>> {
        self.locked_until
    }

    #[must_use]
    pub fn deleted_at(&self) -> Option<DateTime<Utc>> {
        self.deleted_at
    }

    /// Marks the email verified and activates the account.
    pub fn verify_email(&mut self, now: DateTime<Utc>) -> Result<(), DomainError> {
        match self.status {
            UserStatus::PendingVerification => {
                self.status = UserStatus::Active;
                self.email_verified_at = Some(now);
                Ok(())
            }
            UserStatus::Active => Ok(()), // idempotent: a re-sent link is harmless
            from => Err(DomainError::InvalidTransition {
                entity: "user",
                from: from.as_str(),
                to: "active",
            }),
        }
    }

    pub fn suspend(&mut self) -> Result<(), DomainError> {
        if self.status != UserStatus::Active {
            return Err(DomainError::InvalidTransition {
                entity: "user",
                from: self.status.as_str(),
                to: "suspended",
            });
        }
        self.status = UserStatus::Suspended;
        Ok(())
    }

    pub fn restore_access(&mut self) -> Result<(), DomainError> {
        if self.status != UserStatus::Suspended {
            return Err(DomainError::InvalidTransition {
                entity: "user",
                from: self.status.as_str(),
                to: "active",
            });
        }
        self.status = UserStatus::Active;
        Ok(())
    }

    /// Soft-deletes the account. The row is purged later by a maintenance job.
    pub fn soft_delete(&mut self, now: DateTime<Utc>) -> Result<(), DomainError> {
        if self.status == UserStatus::Deleted {
            return Ok(());
        }
        self.status = UserStatus::Deleted;
        self.deleted_at = Some(now);
        Ok(())
    }

    /// Whether authentication is currently blocked by a lockout window.
    #[must_use]
    pub fn is_locked(&self, now: DateTime<Utc>) -> bool {
        self.locked_until.is_some_and(|until| until > now)
    }

    /// Records a failed credential check. Callers decide the lockout policy
    /// from configuration; the domain only tracks the counters.
    pub fn register_failed_login(
        &mut self,
        max_attempts: u16,
        lock_for: chrono::Duration,
        now: DateTime<Utc>,
    ) {
        self.failed_login_count = self.failed_login_count.saturating_add(1);
        if self.failed_login_count >= max_attempts {
            self.locked_until = Some(now + lock_for);
        }
    }

    pub fn register_successful_login(&mut self, now: DateTime<Utc>) {
        self.failed_login_count = 0;
        self.locked_until = None;
        let _ = now;
    }
}

/// A refresh-token rotation family.
///
/// Reuse detection: presenting a token that was already `used` revokes the
/// whole family, because it means two parties hold the same token.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RefreshTokenState {
    Issued,
    Used,
    Revoked,
}

impl RefreshTokenState {
    #[must_use]
    pub fn from_timestamps(
        used_at: Option<DateTime<Utc>>,
        revoked_at: Option<DateTime<Utc>>,
    ) -> Self {
        if revoked_at.is_some() {
            Self::Revoked
        } else if used_at.is_some() {
            Self::Used
        } else {
            Self::Issued
        }
    }

    /// A replay of an already-consumed or revoked token is a theft signal.
    #[must_use]
    pub fn is_replay(self) -> bool {
        !matches!(self, Self::Issued)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn now() -> DateTime<Utc> {
        DateTime::from_timestamp(1_800_000_000, 0).unwrap()
    }

    fn active_user() -> User {
        User::restore(
            Uuid::now_v7(),
            Email::parse("a@b.co").unwrap(),
            UserStatus::Active,
            Some(now()),
            0,
            None,
            now(),
            None,
        )
        .unwrap()
    }

    #[test]
    fn new_user_must_verify_before_active() {
        let mut user = User::new(Uuid::now_v7(), Email::parse("a@b.co").unwrap(), now());
        assert_eq!(user.status(), UserStatus::PendingVerification);
        assert!(!user.status().can_authenticate());
        user.verify_email(now()).unwrap();
        assert_eq!(user.status(), UserStatus::Active);
        assert!(user.status().can_authenticate());
        // idempotent
        user.verify_email(now()).unwrap();
    }

    #[test]
    fn restore_rejects_active_without_verification() {
        let result = User::restore(
            Uuid::now_v7(),
            Email::parse("a@b.co").unwrap(),
            UserStatus::Active,
            None,
            0,
            None,
            now(),
            None,
        );
        assert!(result.is_err());
    }

    #[test]
    fn lockout_after_max_attempts() {
        let mut user = active_user();
        let lock = chrono::Duration::minutes(15);
        for _ in 0..4 {
            user.register_failed_login(5, lock, now());
        }
        assert!(!user.is_locked(now()));
        user.register_failed_login(5, lock, now());
        assert!(user.is_locked(now()));
        assert!(!user.is_locked(now() + chrono::Duration::minutes(16)));
        user.register_successful_login(now());
        assert!(!user.is_locked(now()));
    }

    #[test]
    fn delete_sets_timestamp_and_status_together() {
        let mut user = active_user();
        user.soft_delete(now()).unwrap();
        assert_eq!(user.status(), UserStatus::Deleted);
        assert_eq!(user.deleted_at, Some(now()));
    }

    #[test]
    fn refresh_replay_detection() {
        assert!(!RefreshTokenState::from_timestamps(None, None).is_replay());
        assert!(RefreshTokenState::from_timestamps(Some(now()), None).is_replay());
        assert!(RefreshTokenState::from_timestamps(None, Some(now())).is_replay());
    }
}
