//! Process-wide state shared by handlers.
//!
//! Every dependency arrives as an `Arc<dyn ...>` field once its adapter
//! exists. Handlers access them through this struct, never through globals, so
//! tests can substitute a fake without a running database.

use std::sync::Arc;

use lingua_application::Clock;
use lingua_application::auth::{AuthDeps, AuthPolicy};
use lingua_application::learning::{LearningDeps, LearningPolicy};
use lingua_application::ports::{LearningRepository, PasswordHasher, SessionStore, UserRepository};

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
}

impl AppState {
    /// State without auth wiring: used by readiness/system tests.
    #[must_use]
    pub fn new(config: Config) -> Self {
        Self {
            config: Arc::new(config),
            auth: None,
            learning: None,
        }
    }

    /// State with the full auth dependency set.
    #[must_use]
    pub fn with_auth(
        config: Config,
        users: Arc<dyn UserRepository>,
        hasher: Arc<dyn PasswordHasher>,
        sessions: Arc<dyn SessionStore>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        let policy = AuthPolicy {
            max_login_attempts: config.auth.max_login_attempts,
            lockout_minutes: config.auth.lockout_seconds / 60,
        };
        let auth = AuthDeps {
            users,
            hasher,
            sessions,
            clock,
            policy,
        };
        Self {
            config: Arc::new(config),
            auth: Some(auth),
            learning: None,
        }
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
    }
}
