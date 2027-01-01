//! Authentication use cases: registration, login, refresh, logout.

use std::sync::Arc;

use lingua_domain::identity::User;
use lingua_domain::value::Email;
use lingua_domain::{DomainError, NewId};

use crate::clock::Clock;
use crate::error::AppError;
use crate::ports::{IssuedSession, PasswordHasher, SessionStore, UserRepository};

/// Policy knobs that belong to configuration, not to the domain.
#[derive(Debug, Clone, Copy)]
pub struct AuthPolicy {
    pub max_login_attempts: u16,
    pub lockout_minutes: i64,
}

impl Default for AuthPolicy {
    fn default() -> Self {
        Self {
            max_login_attempts: 5,
            lockout_minutes: 15,
        }
    }
}

/// Collaborators of every auth use case.
#[derive(Clone)]
pub struct AuthDeps {
    pub users: Arc<dyn UserRepository>,
    pub hasher: Arc<dyn PasswordHasher>,
    pub sessions: Arc<dyn SessionStore>,
    pub clock: Arc<dyn Clock>,
    pub policy: AuthPolicy,
}

/// Password rules enforced server-side at registration.
///
/// Minimum 12 characters, at most 128 bytes. Strength meters are a UX
/// concern; the server only enforces what it can verify deterministically.
pub fn validate_password(password: &str) -> Result<(), AppError> {
    if password.chars().count() < 12 {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must be at least 12 characters",
        }));
    }
    if password.len() > 128 {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must be at most 128 bytes",
        }));
    }
    if password.trim().is_empty() {
        return Err(AppError::Domain(DomainError::Validation {
            field: "password",
            message: "must not be blank",
        }));
    }
    Ok(())
}

/// Registers a pending user. No session is issued until the email is verified.
pub async fn register(
    deps: &AuthDeps,
    email: &str,
    password: &str,
    display_name: &str,
) -> Result<User, AppError> {
    let email = Email::parse(email)?;
    validate_password(password)?;
    if display_name.trim().is_empty() {
        return Err(AppError::Domain(DomainError::MissingField {
            field: "display_name",
        }));
    }
    if deps.users.find_by_email(&email).await?.is_some() {
        return Err(AppError::Conflict("email already registered".into()));
    }
    let user = User::new(NewId::generate().into_uuid(), email, deps.clock.now());
    let hash = deps.hasher.hash(password).await?;
    deps.users.create(&user, &hash, display_name).await?;
    Ok(user)
}

/// Creates a one-time verification token for a user. The plaintext is handed
/// to the email job; the database keeps only its SHA-256.
pub async fn issue_email_verification(
    deps: &AuthDeps,
    user: &User,
    ttl: chrono::Duration,
) -> Result<String, AppError> {
    let token = crate::tokens::AccessToken::new(format!(
        "{}-{}",
        uuid::Uuid::now_v7(),
        uuid::Uuid::now_v7()
    ));
    let hash = crate::tokens::hash_secret(token.expose());
    deps.users
        .create_verification_token(user.id(), &hash, deps.clock.now() + ttl)
        .await?;
    Ok(token.expose().to_owned())
}

/// Verifies an email from its token and activates the account.
pub async fn verify_email(deps: &AuthDeps, token: &str) -> Result<User, AppError> {
    let hash = crate::tokens::hash_secret(token);
    let user_id = deps
        .users
        .consume_verification_token(&hash, deps.clock.now())
        .await?
        .ok_or(AppError::Unauthenticated)?;
    let mut user = deps
        .users
        .find_by_id(user_id)
        .await?
        .ok_or(AppError::Unauthenticated)?;
    user.verify_email(deps.clock.now())?;
    deps.users.update(&user).await?;
    Ok(user)
}

/// Verifies credentials and opens a session.
///
/// Anti-enumeration: an unknown email still performs a dummy hash check, and
/// both "unknown user" and "wrong password" surface as `InvalidCredentials`.
pub async fn login(
    deps: &AuthDeps,
    email: &str,
    password: &str,
    device_label: Option<&str>,
) -> Result<IssuedSession, AppError> {
    let email = Email::parse(email)?;
    let now = deps.clock.now();
    let Some(mut user) = deps.users.find_by_email(&email).await? else {
        // Burn comparable time so response timing does not reveal existence.
        let _ = deps.hasher.verify(password, DUMMY_HASH).await;
        return Err(AppError::InvalidCredentials);
    };

    if user.is_locked(now) {
        return Err(AppError::AccountLocked {
            until: now + chrono::Duration::minutes(deps.policy.lockout_minutes),
        });
    }

    let stored_hash = deps
        .users
        .password_hash(user.id())
        .await?
        .ok_or(AppError::InvalidCredentials)?;
    if !deps.hasher.verify(password, &stored_hash).await? {
        user.register_failed_login(
            deps.policy.max_login_attempts,
            chrono::Duration::minutes(deps.policy.lockout_minutes),
            now,
        );
        deps.users.update(&user).await?;
        return Err(AppError::InvalidCredentials);
    }
    if !user.status().can_authenticate() {
        return match user.status() {
            lingua_domain::identity::UserStatus::PendingVerification => {
                Err(AppError::EmailNotVerified)
            }
            _ => Err(AppError::Forbidden),
        };
    }
    user.register_successful_login(now);
    deps.users.update(&user).await?;
    deps.sessions.issue(user.id(), device_label, now).await
}

/// Exchanges a refresh token for a rotated pair.
pub async fn refresh(deps: &AuthDeps, refresh_token: &str) -> Result<IssuedSession, AppError> {
    if refresh_token.is_empty() {
        return Err(AppError::Unauthenticated);
    }
    deps.sessions.rotate(refresh_token, deps.clock.now()).await
}

/// Ends one session. Idempotent: revoking twice is a no-op.
pub async fn logout(deps: &AuthDeps, session_id: uuid::Uuid) -> Result<(), AppError> {
    deps.sessions
        .revoke(session_id, "logout", deps.clock.now())
        .await
}

/// Fixed Argon2id hash of a throwaway password used only to equalize timing on
/// unknown emails. Not a secret and not a credential.
const DUMMY_HASH: &str = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$5m5Q5Y9l6V8vB0m3F7Yx0m6m0m1Z5G0b5q5mW9xH2sM";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_policy() {
        assert!(validate_password("short").is_err());
        assert!(validate_password("            ").is_err());
        assert!(validate_password("correct horse battery staple").is_ok());
        assert!(validate_password(&"a".repeat(129)).is_err());
    }
}
