//! Process-wide state shared by handlers.
//!
//! Every dependency arrives as an `Arc<dyn ...>` field once its adapter
//! exists. Handlers access them through this struct, never through globals, so
//! tests can substitute a fake without a running database.

use std::sync::Arc;

use lingua_application::Clock;
use lingua_application::auth::{AuthDeps, AuthPolicy};
use lingua_application::learning::{LearningDeps, LearningPolicy};
use lingua_application::ports::{
    EmailSender, LearningRepository, PasswordHasher, ProfileRepository, ReviewRepository,
    SessionStore, UserRepository,
};
use lingua_application::profile::ProfileDeps;
use lingua_application::review::ReviewDeps;
use lingua_infrastructure::InMemoryEmailSender;

use crate::config::Config;

/// Cheap to clone: every field is behind an `Arc`.
#[derive(Clone)]
pub struct AppState {
    config: Arc<Config>,
    /// `None` when the process runs without a database (health-only tests).
    /// Auth routes are only mounted when this is `Some`.
    auth: Option<AuthDeps>,
    /// Catalog and progress routes; `None` without a database.
    learning: Option<LearningDeps>,
    /// Profile and preferences routes; `None` without a database.
    profile: Option<ProfileDeps>,
    /// Review/SRS routes; `None` without a database.
    review: Option<ReviewDeps>,
}

impl AppState {
    /// State without auth wiring: used by readiness/system tests.
    #[must_use]
    pub fn new(config: Config) -> Self {
        Self {
            config: Arc::new(config),
            auth: None,
            learning: None,
            profile: None,
            review: None,
        }
    }

    /// State with the full auth dependency set and a deterministic in-memory
    /// email sender (adequate for tests; production wires the real adapter).
    #[must_use]
    pub fn with_auth(
        config: Config,
        users: Arc<dyn UserRepository>,
        hasher: Arc<dyn PasswordHasher>,
        sessions: Arc<dyn SessionStore>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        let policy = auth_policy(&config);
        let email: Arc<dyn EmailSender> = Arc::new(InMemoryEmailSender::new());
        let auth = AuthDeps {
            users,
            hasher,
            sessions,
            clock,
            email,
            rate_limiter: None,
            web_app_url: config.web_app_url.clone(),
            policy,
        };
        Self::with_auth_deps(config, auth)
    }

    /// State with an explicitly assembled `AuthDeps` (production email,
    /// rate limiter, or deterministic test doubles).
    #[must_use]
    pub fn with_auth_deps(config: Config, auth: AuthDeps) -> Self {
        Self {
            config: Arc::new(config),
            auth: Some(auth),
            learning: None,
            profile: None,
            review: None,
        }
    }

    /// Attaches profile/preference dependencies.
    #[must_use]
    pub fn with_profile(mut self, repo: Arc<dyn ProfileRepository>, clock: Arc<dyn Clock>) -> Self {
        self.profile = Some(ProfileDeps {
            profiles: repo,
            clock,
        });
        self
    }

    /// Attaches review/SRS dependencies.
    #[must_use]
    pub fn with_review(mut self, repo: Arc<dyn ReviewRepository>, clock: Arc<dyn Clock>) -> Self {
        self.review = Some(ReviewDeps { repo, clock });
        self
    }

    /// Attaches catalog/progress dependencies. Called only when a database is
    /// configured, so the learning routes stay unmounted otherwise.
    #[must_use]
    pub fn with_learning(
        mut self,
        repo: Arc<dyn LearningRepository>,
        clock: Arc<dyn Clock>,
        policy: LearningPolicy,
    ) -> Self {
        self.learning = Some(LearningDeps {
            repo,
            clock,
            policy,
        });
        self
    }

    #[must_use]
    pub fn config(&self) -> &Config {
        &self.config
    }

    /// Auth dependencies, or `None` when the server runs without a database.
    #[must_use]
    pub fn auth(&self) -> Option<&AuthDeps> {
        self.auth.as_ref()
    }

    /// Learning dependencies, or `None` when the server runs without a database.
    #[must_use]
    pub fn learning(&self) -> Option<&LearningDeps> {
        self.learning.as_ref()
    }

    #[must_use]
    pub fn profile(&self) -> Option<&ProfileDeps> {
        self.profile.as_ref()
    }

    #[must_use]
    pub fn review(&self) -> Option<&ReviewDeps> {
        self.review.as_ref()
    }
}

/// Shared policy mapping from configuration to application-layer rules.
#[must_use]
pub fn auth_policy(config: &Config) -> AuthPolicy {
    AuthPolicy {
        max_login_attempts: config.auth.max_login_attempts,
        lockout_minutes: (config.auth.lockout_seconds / 60).max(1),
        email_verification_ttl_minutes: (config.auth.email_verification_ttl_seconds / 60).max(1),
        password_reset_ttl_minutes: (config.auth.password_reset_ttl_seconds / 60).max(1),
        rate_limit_per_minute: config.rate_limit.auth_per_minute,
        rate_limit_window_seconds: config.rate_limit.window_seconds,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn state_is_cheap_to_clone_and_keeps_config() {
        let state = AppState::new(Config::for_tests());
        let clone = state.clone();
        assert_eq!(clone.config().bind_addr, state.config().bind_addr);
        assert!(clone.auth().is_none());
        assert!(clone.profile().is_none());
        assert!(clone.review().is_none());
    }

    #[test]
    fn policy_maps_config_ttls_to_minutes() {
        let config = Config::for_tests();
        let policy = auth_policy(&config);
        assert_eq!(policy.email_verification_ttl_minutes, 1440);
        assert_eq!(policy.password_reset_ttl_minutes, 60);
        assert_eq!(policy.rate_limit_per_minute, 10);
    }
}
