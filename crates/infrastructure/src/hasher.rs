//! `PasswordHasher` over the Argon2id implementation in
//! `lingua-authentication`.

use lingua_application::AppError;
use lingua_application::ports::{PasswordHasher, PortFuture};
use lingua_authentication::{Argon2Config, hash_password, verify_password};

/// Argon2id hasher honouring the configured cost.
#[derive(Debug, Clone, Copy)]
pub struct Argon2PasswordHasher {
    config: Argon2Config,
}

impl Argon2PasswordHasher {
    #[must_use]
    pub fn new(config: Argon2Config) -> Self {
        Self { config }
    }
}

impl PasswordHasher for Argon2PasswordHasher {
    fn hash(&self, password: &str) -> PortFuture<'_, String> {
        let config = self.config;
        let password = password.to_owned();
        Box::pin(async move {
            hash_password(config, password)
                .await
                .map_err(AppError::internal)
        })
    }

    fn verify(&self, password: &str, hash: &str) -> PortFuture<'_, bool> {
        let password = password.to_owned();
        let hash = hash.to_owned();
        Box::pin(async move {
            verify_password(password, hash)
                .await
                .map_err(AppError::internal)
        })
    }
}

/// Wall-clock `Clock` for production wiring.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl lingua_application::Clock for SystemClock {
    fn now(&self) -> chrono::DateTime<chrono::Utc> {
        chrono::Utc::now()
    }
}
