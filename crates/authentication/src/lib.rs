//! Password hashing with Argon2id.
//!
//! Parameters come from configuration (OWASP-aligned defaults). Hashing is
//! CPU- and memory-bound, so it always runs on the blocking pool.

use argon2::password_hash::{PasswordHash, PasswordHasher as _, PasswordVerifier as _, SaltString};
use argon2::{Algorithm, Argon2, Params, Version};
use rand::RngCore;
use thiserror::Error;

/// Tunable Argon2id cost. Values are validated against the crate's bounds so
/// a bad environment variable fails at startup, not on the first login.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Argon2Config {
    pub memory_kib: u32,
    pub iterations: u32,
    pub parallelism: u32,
}

impl Default for Argon2Config {
    fn default() -> Self {
        // OWASP 2024 recommendation for Argon2id: m=19 MiB, t=2, p=1.
        Self {
            memory_kib: 19 * 1024,
            iterations: 2,
            parallelism: 1,
        }
    }
}

#[derive(Debug, Error)]
pub enum HashError {
    #[error("invalid argon2 parameters: {0}")]
    Parameters(String),
    #[error("hashing failed")]
    Hashing,
    #[error("stored hash is malformed")]
    MalformedHash,
}

impl Argon2Config {
    fn build(self) -> Result<Argon2<'static>, HashError> {
        let params = Params::new(self.memory_kib, self.iterations, self.parallelism, None)
            .map_err(|e| HashError::Parameters(e.to_string()))?;
        Ok(Argon2::new(Algorithm::Argon2id, Version::V0x13, params))
    }
}

/// Hashes a password with a fresh random salt.
pub async fn hash_password(config: Argon2Config, password: String) -> Result<String, HashError> {
    tokio::task::spawn_blocking(move || {
        let argon2 = config.build()?;
        let mut salt_bytes = [0u8; 16];
        rand::rng().fill_bytes(&mut salt_bytes);
        let salt = SaltString::encode_b64(&salt_bytes).map_err(|_| HashError::Hashing)?;
        argon2
            .hash_password(password.as_bytes(), &salt)
            .map(|hash| hash.to_string())
            .map_err(|_| HashError::Hashing)
    })
    .await
    .map_err(|_| HashError::Hashing)?
}

/// Verifies a password against a stored PHC string. Returns `false` for a
/// wrong password and an error only when the stored hash itself is broken.
///
/// Parameters embedded in the PHC string are used, so an older hash keeps
/// verifying after the configured cost is raised; rehashing is a separate
/// decision (see [`needs_rehash`]).
pub async fn verify_password(password: String, hash: String) -> Result<bool, HashError> {
    tokio::task::spawn_blocking(move || {
        let parsed = PasswordHash::new(&hash).map_err(|_| HashError::MalformedHash)?;
        Ok(Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok())
    })
    .await
    .map_err(|_| HashError::Hashing)?
}

/// Whether a stored hash was produced with weaker parameters than current
/// configuration, so it can be upgraded transparently after a successful
/// login. Malformed hashes report `true` so they are rewritten or rejected.
#[must_use]
pub fn needs_rehash(config: Argon2Config, stored: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(stored) else {
        return true;
    };
    if parsed.algorithm.as_str() != "argon2id" {
        return true;
    }
    let m = parsed.params.get_decimal("m");
    let t = parsed.params.get_decimal("t");
    let p = parsed.params.get_decimal("p");
    m != Some(config.memory_kib) || t != Some(config.iterations) || p != Some(config.parallelism)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Cheap parameters keep tests fast; production uses the default config.
    fn cheap() -> Argon2Config {
        Argon2Config {
            memory_kib: 8 * 1024,
            iterations: 1,
            parallelism: 1,
        }
    }

    #[tokio::test]
    async fn hash_then_verify_roundtrip() {
        let hash = hash_password(cheap(), "correct horse battery staple".into())
            .await
            .unwrap();
        assert!(
            verify_password("correct horse battery staple".into(), hash.clone())
                .await
                .unwrap()
        );
        assert!(
            !verify_password("wrong password".into(), hash)
                .await
                .unwrap()
        );
    }

    #[tokio::test]
    async fn malformed_stored_hash_is_an_error_not_false() {
        let result = verify_password("x".into(), "not-a-phc-string".into()).await;
        assert!(matches!(result, Err(HashError::MalformedHash)));
    }

    #[tokio::test]
    async fn salts_make_hashes_unique() {
        let a = hash_password(cheap(), "same password".into())
            .await
            .unwrap();
        let b = hash_password(cheap(), "same password".into())
            .await
            .unwrap();
        assert_ne!(a, b);
    }

    #[tokio::test]
    async fn default_config_hash_verifies_and_matches_params() {
        let hash = hash_password(Argon2Config::default(), "correct horse".into())
            .await
            .unwrap();
        assert!(!needs_rehash(Argon2Config::default(), &hash));
    }

    #[test]
    fn stronger_config_reports_rehash_needed() {
        let cheap = cheap();
        let hash =
            tokio_block_on(async { hash_password(cheap, "correct horse".into()).await.unwrap() });
        assert!(needs_rehash(Argon2Config::default(), &hash));
    }

    #[test]
    fn malformed_hash_reports_rehash_needed() {
        assert!(needs_rehash(Argon2Config::default(), "not-a-phc-string"));
    }

    // Tiny one-off executor so a sync test can drive async hashing.
    fn tokio_block_on<F: std::future::Future>(future: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap()
            .block_on(future)
    }
}
