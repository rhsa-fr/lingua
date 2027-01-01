//! Opaque token generation and hashing.
//!
//! Tokens are high-entropy random strings handed to the client exactly once and
//! stored server-side only as SHA-256 hashes: a database leak does not yield
//! usable session or refresh tokens.

use rand::RngCore;
use sha2::{Digest, Sha256};

/// 32 random bytes, hex-encoded: 64 characters of 256-bit entropy.
#[must_use]
pub fn generate_token() -> String {
    let mut bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut bytes);
    to_hex(&bytes)
}

/// SHA-256 of a token, as stored in `sessions.token_hash` /
/// `refresh_tokens.token_hash` (bytea).
#[must_use]
pub fn hash_token(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

fn to_hex(bytes: &[u8]) -> String {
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
    fn tokens_are_unique_and_hashable() {
        let a = generate_token();
        let b = generate_token();
        assert_eq!(a.len(), 64);
        assert_ne!(a, b);
        assert_eq!(hash_token(&a).len(), 32);
        assert_ne!(hash_token(&a), hash_token(&b));
    }
}
