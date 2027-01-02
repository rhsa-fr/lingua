//! Opaque token primitives.
//!
//! Tokens are handed to clients as opaque strings and stored server-side as
//! SHA-256 hashes; the plaintext never touches the database or logs.

use std::fmt;

use crate::error::AppError;

/// Lifetime-bound token issued by the server (session or access token).
#[derive(Clone, PartialEq, Eq)]
pub struct AccessToken(String);

impl AccessToken {
    /// Wraps a token produced by a [`crate::ports::TokenIssuer`].
    #[must_use]
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }

    #[must_use]
    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for AccessToken {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        // Never print a bearer token, even in debug logs or panic messages.
        f.write_str("AccessToken(<redacted>)")
    }
}

/// High-entropy refresh secret sent to a client exactly once.
#[derive(Clone, PartialEq, Eq)]
pub struct RefreshSecret(String);

impl RefreshSecret {
    #[must_use]
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }

    #[must_use]
    pub fn expose(&self) -> &str {
        &self.0
    }

    pub fn parse(value: &str) -> Result<Self, AppError> {
        if value.len() < 32 || value.len() > 256 {
            return Err(AppError::Unauthenticated);
        }
        Ok(Self(value.to_owned()))
    }
}

impl fmt::Debug for RefreshSecret {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("RefreshSecret(<redacted>)")
    }
}

/// SHA-256 of a secret, for storage. Only the hash ever reaches the database.
#[must_use]
pub fn hash_secret(secret: &str) -> [u8; 32] {
    use sha2::{Digest, Sha256};
    Sha256::digest(secret.as_bytes()).into()
}

/// 32 random bytes as lowercase hex: 256 bits of entropy for single-use
/// verification and password-reset links.
#[must_use]
pub fn generate_opaque_token() -> String {
    use rand::RngCore as _;
    let mut bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut bytes);
    hex_encode(&bytes)
}

/// Lowercase hex encoding used for hashed rate-limit bucket keys.
#[must_use]
pub fn hex_encode(bytes: &[u8]) -> String {
    use std::fmt::Write as _;
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        let _ = write!(out, "{byte:02x}");
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_is_stable_and_not_the_secret() {
        let h = hash_secret("hello");
        assert_eq!(h, hash_secret("hello"));
        assert_ne!(h, hash_secret("hellO"));
        assert_ne!(&h[..], b"hello");
    }

    #[test]
    fn debug_never_prints_the_secret() {
        let token = AccessToken::new("super-secret");
        assert!(!format!("{token:?}").contains("super-secret"));
        let refresh = RefreshSecret::new("another-secret");
        assert!(!format!("{refresh:?}").contains("another-secret"));
    }
}
