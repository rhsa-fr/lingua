//! Environment-backed configuration.
//!
//! Every variable has a documented default and a validation rule, so a
//! deployment either starts with a coherent configuration or refuses to start
//! with a message naming the offending variable. `.env.example` is the
//! authoritative list of names.

use std::str::FromStr;

/// Runtime configuration, shared by the server and the worker (later).
#[derive(Debug, Clone)]
pub struct Config {
    pub bind_addr: String,
    pub environment: Environment,
    pub database_url: Option<String>,
    pub database_max_connections: u32,
    pub cors_allowed_origins: Vec<String>,
    pub log_level: String,
    /// Public origin of the web learner app, used to build email links.
    pub web_app_url: String,
    /// Secret material is read here but never logged; see `Config::from_env`.
    pub auth: AuthConfig,
    pub learning: LearningConfig,
    pub email: EmailConfig,
    pub rate_limit: RateLimitConfig,
}

/// Outbound email configuration (`.env.example` §Email).
#[derive(Debug, Clone)]
pub struct EmailConfig {
    /// `None` in development selects the local file outbox.
    pub smtp_host: Option<String>,
    pub smtp_port: u16,
    pub smtp_username: Option<String>,
    pub smtp_password: Option<String>,
    pub smtp_from: String,
    pub smtp_tls_mode: String,
    pub outbox_dir: String,
}

impl Default for EmailConfig {
    fn default() -> Self {
        Self {
            smtp_host: None,
            smtp_port: 1025,
            smtp_username: None,
            smtp_password: None,
            smtp_from: "Lingua <no-reply@lingua.local>".to_owned(),
            smtp_tls_mode: "starttls".to_owned(),
            outbox_dir: "var/email-outbox".to_owned(),
        }
    }
}

/// Auth rate limiting knobs (`.env.example` §Rate limiting).
#[derive(Debug, Clone, Copy)]
pub struct RateLimitConfig {
    /// Requests per identifier per window on auth endpoints; `0` disables.
    pub auth_per_minute: u32,
    pub window_seconds: i64,
}

impl Default for RateLimitConfig {
    fn default() -> Self {
        Self {
            auth_per_minute: 10,
            window_seconds: 60,
        }
    }
}

/// XP and progression rules from PRD §8, configurable per environment.
#[derive(Debug, Clone, Copy)]
pub struct LearningConfig {
    pub xp_per_correct: i64,
    pub xp_lesson_completion: i64,
    pub xp_perfect_bonus: i64,
    pub xp_first_completion: i64,
    pub daily_goal_xp: i64,
    pub level_xp_step: i64,
}

impl Default for LearningConfig {
    fn default() -> Self {
        Self {
            xp_per_correct: 1,
            xp_lesson_completion: 10,
            xp_perfect_bonus: 5,
            xp_first_completion: 10,
            daily_goal_xp: 20,
            level_xp_step: 100,
        }
    }
}

/// Authentication knobs mirrored from `.env.example`.
#[derive(Debug, Clone)]
pub struct AuthConfig {
    pub access_token_ttl_seconds: i64,
    pub refresh_token_ttl_seconds: i64,
    pub argon2_memory_kib: u32,
    pub argon2_iterations: u32,
    pub argon2_parallelism: u32,
    pub max_login_attempts: u16,
    pub lockout_seconds: i64,
    pub email_verification_ttl_seconds: i64,
    pub password_reset_ttl_seconds: i64,
}

impl Default for AuthConfig {
    fn default() -> Self {
        Self {
            access_token_ttl_seconds: 900,
            refresh_token_ttl_seconds: 2_592_000,
            argon2_memory_kib: 19_456,
            argon2_iterations: 2,
            argon2_parallelism: 1,
            max_login_attempts: 5,
            lockout_seconds: 900,
            email_verification_ttl_seconds: 86_400,
            password_reset_ttl_seconds: 3_600,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Environment {
    Development,
    Test,
    Staging,
    Production,
}

impl Environment {
    #[must_use]
    pub fn is_production_like(self) -> bool {
        matches!(self, Self::Staging | Self::Production)
    }

    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Development => "development",
            Self::Test => "test",
            Self::Staging => "staging",
            Self::Production => "production",
        }
    }
}

impl FromStr for Environment {
    type Err = ConfigError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_lowercase().as_str() {
            "development" | "dev" => Ok(Self::Development),
            "test" => Ok(Self::Test),
            "staging" => Ok(Self::Staging),
            "production" | "prod" => Ok(Self::Production),
            other => Err(ConfigError::Invalid {
                key: "APP_ENV",
                value: other.to_owned(),
            }),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum ConfigError {
    #[error("invalid value for {key}: `{value}`")]
    Invalid { key: &'static str, value: String },
    #[error("missing required variable {0}")]
    Missing(&'static str),
}

impl Config {
    /// Reads the process environment. `.env` is loaded by the binary before
    /// this is called.
    pub fn from_env() -> Result<Self, ConfigError> {
        let bind_addr = std::env::var("APP_BIND_ADDR").unwrap_or_else(|_| {
            let host = std::env::var("IP").unwrap_or_else(|_| "127.0.0.1".to_owned());
            let port = std::env::var("PORT").unwrap_or_else(|_| "8080".to_owned());
            format!("{host}:{port}")
        });
        let environment = std::env::var("APP_ENV")
            .map_or(Ok(Environment::Development), |v| Environment::from_str(&v))?;
        let database_url = std::env::var("DATABASE_URL")
            .ok()
            .filter(|v| !v.trim().is_empty());

        if environment.is_production_like() && database_url.is_none() {
            return Err(ConfigError::Missing("DATABASE_URL"));
        }

        let database_max_connections = match std::env::var("DATABASE_MAX_CONNECTIONS") {
            Ok(raw) => raw.parse::<u32>().map_err(|_| ConfigError::Invalid {
                key: "DATABASE_MAX_CONNECTIONS",
                value: raw,
            })?,
            Err(_) => 10,
        };
        if database_max_connections == 0 {
            return Err(ConfigError::Invalid {
                key: "DATABASE_MAX_CONNECTIONS",
                value: "0".into(),
            });
        }

        let cors_allowed_origins = std::env::var("CORS_ALLOWED_ORIGINS")
            .unwrap_or_else(|_| {
                "http://localhost:8080,http://localhost:8081,\
                 http://127.0.0.1:8080,http://127.0.0.1:8081"
                    .to_owned()
            })
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .collect();

        let log_level = std::env::var("LOG_LEVEL").unwrap_or_else(|_| "info".to_owned());
        let web_app_url = std::env::var("WEB_APP_URL")
            .ok()
            .filter(|value| !value.trim().is_empty())
            .unwrap_or_else(|| "http://localhost:8081".to_owned());

        let auth = AuthConfig {
            access_token_ttl_seconds: parse_env_i64(
                "AUTH_ACCESS_TOKEN_TTL_SECONDS",
                AuthConfig::default().access_token_ttl_seconds,
            )?,
            refresh_token_ttl_seconds: parse_env_i64(
                "AUTH_REFRESH_TOKEN_TTL_SECONDS",
                AuthConfig::default().refresh_token_ttl_seconds,
            )?,
            argon2_memory_kib: parse_env_u32(
                "AUTH_ARGON2_MEMORY_KIB",
                AuthConfig::default().argon2_memory_kib,
            )?,
            argon2_iterations: parse_env_u32(
                "AUTH_ARGON2_ITERATIONS",
                AuthConfig::default().argon2_iterations,
            )?,
            argon2_parallelism: parse_env_u32(
                "AUTH_ARGON2_PARALLELISM",
                AuthConfig::default().argon2_parallelism,
            )?,
            max_login_attempts: u16::try_from(parse_env_u32(
                "AUTH_MAX_LOGIN_ATTEMPTS",
                u32::from(AuthConfig::default().max_login_attempts),
            )?)
            .map_err(|_| ConfigError::Invalid {
                key: "AUTH_MAX_LOGIN_ATTEMPTS",
                value: "out of range".into(),
            })?,
            lockout_seconds: parse_env_i64(
                "AUTH_LOGIN_LOCKOUT_SECONDS",
                AuthConfig::default().lockout_seconds,
            )?,
            email_verification_ttl_seconds: parse_env_i64(
                "AUTH_EMAIL_VERIFICATION_TTL_SECONDS",
                AuthConfig::default().email_verification_ttl_seconds,
            )?,
            password_reset_ttl_seconds: parse_env_i64(
                "AUTH_PASSWORD_RESET_TTL_SECONDS",
                AuthConfig::default().password_reset_ttl_seconds,
            )?,
        };

        let default_email = EmailConfig::default();
        let smtp_host = std::env::var("SMTP_HOST")
            .ok()
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty());
        if environment.is_production_like() && smtp_host.is_none() {
            return Err(ConfigError::Missing("SMTP_HOST"));
        }
        let smtp_port = u16::try_from(parse_env_u32(
            "SMTP_PORT",
            u32::from(default_email.smtp_port),
        )?)
        .map_err(|_| ConfigError::Invalid {
            key: "SMTP_PORT",
            value: "out of range".into(),
        })?;
        let email = EmailConfig {
            smtp_host,
            smtp_port,
            smtp_username: std::env::var("SMTP_USERNAME")
                .ok()
                .filter(|value| !value.trim().is_empty()),
            smtp_password: std::env::var("SMTP_PASSWORD")
                .ok()
                .filter(|value| !value.is_empty()),
            smtp_from: std::env::var("SMTP_FROM_ADDRESS")
                .ok()
                .filter(|value| !value.trim().is_empty())
                .unwrap_or(default_email.smtp_from),
            smtp_tls_mode: std::env::var("SMTP_TLS_MODE")
                .ok()
                .filter(|value| !value.trim().is_empty())
                .unwrap_or(default_email.smtp_tls_mode),
            outbox_dir: std::env::var("EMAIL_OUTBOX_DIR")
                .ok()
                .filter(|value| !value.trim().is_empty())
                .unwrap_or(default_email.outbox_dir),
        };

        let rate_limit = RateLimitConfig {
            auth_per_minute: parse_env_u32(
                "RATE_LIMIT_AUTH_PER_MINUTE",
                RateLimitConfig::default().auth_per_minute,
            )?,
            window_seconds: 60,
        };

        let learning = LearningConfig {
            xp_per_correct: parse_env_i64(
                "LEARNING_XP_PER_CORRECT",
                LearningConfig::default().xp_per_correct,
            )?,
            xp_lesson_completion: parse_env_i64(
                "LEARNING_XP_LESSON_COMPLETION",
                LearningConfig::default().xp_lesson_completion,
            )?,
            xp_perfect_bonus: parse_env_i64(
                "LEARNING_XP_PERFECT_BONUS",
                LearningConfig::default().xp_perfect_bonus,
            )?,
            xp_first_completion: parse_env_i64(
                "LEARNING_XP_FIRST_COMPLETION",
                LearningConfig::default().xp_first_completion,
            )?,
            daily_goal_xp: parse_env_i64(
                "LEARNING_DAILY_GOAL_XP",
                LearningConfig::default().daily_goal_xp,
            )?,
            level_xp_step: parse_env_i64(
                "LEARNING_LEVEL_XP_STEP",
                LearningConfig::default().level_xp_step,
            )?,
        };
        if learning.level_xp_step < 1 || learning.daily_goal_xp < 1 {
            return Err(ConfigError::Invalid {
                key: "LEARNING_LEVEL_XP_STEP",
                value: "must be positive".into(),
            });
        }

        Ok(Self {
            bind_addr,
            environment,
            database_url,
            database_max_connections,
            cors_allowed_origins,
            log_level,
            web_app_url,
            auth,
            learning,
            email,
            rate_limit,
        })
    }

    /// Development configuration used by tests and `cargo run` without env.
    #[must_use]
    pub fn for_tests() -> Self {
        Self {
            bind_addr: "127.0.0.1:0".to_owned(),
            environment: Environment::Test,
            database_url: None,
            database_max_connections: 5,
            cors_allowed_origins: vec!["http://localhost:8080".to_owned()],
            log_level: "warn".to_owned(),
            web_app_url: "http://localhost:8081".to_owned(),
            auth: AuthConfig::default(),
            learning: LearningConfig::default(),
            email: EmailConfig::default(),
            rate_limit: RateLimitConfig::default(),
        }
    }
}

fn parse_env_i64(key: &'static str, default: i64) -> Result<i64, ConfigError> {
    match std::env::var(key) {
        Ok(raw) => raw
            .parse::<i64>()
            .map_err(|_| ConfigError::Invalid { key, value: raw }),
        Err(_) => Ok(default),
    }
}

fn parse_env_u32(key: &'static str, default: u32) -> Result<u32, ConfigError> {
    match std::env::var(key) {
        Ok(raw) => raw
            .parse::<u32>()
            .map_err(|_| ConfigError::Invalid { key, value: raw }),
        Err(_) => Ok(default),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn environment_parsing_is_case_insensitive_and_strict() {
        assert_eq!(
            "PROD".parse::<Environment>().unwrap(),
            Environment::Production
        );
        assert_eq!(
            "dev".parse::<Environment>().unwrap(),
            Environment::Development
        );
        assert!("stagingg".parse::<Environment>().is_err());
    }

    #[test]
    fn production_like_requires_database() {
        assert!(Environment::Production.is_production_like());
        assert!(Environment::Staging.is_production_like());
        assert!(!Environment::Development.is_production_like());
    }
}
