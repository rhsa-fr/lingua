//! RBAC policy: roles, permissions and the rules that combine them.
//!
//! Pure policy, no I/O and no HTTP. The API adapter asks this crate "may this
//! principal do X?", and the repository only supplies the granted role codes.

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

/// A permission code in `resource:action` form, e.g. `courses:publish`.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub struct Permission(String);

impl Permission {
    /// Parses and validates `resource:action`.
    pub fn parse(raw: &str) -> Result<Self, PermissionError> {
        let (resource, action) = raw.split_once(':').ok_or(PermissionError::Shape)?;
        let segment_ok = |s: &str| {
            !s.is_empty()
                && s.chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
                && s.starts_with(|c: char| c.is_ascii_lowercase())
        };
        if segment_ok(resource) && segment_ok(action) {
            Ok(Self(raw.to_owned()))
        } else {
            Err(PermissionError::Shape)
        }
    }

    #[must_use]
    pub fn resource(&self) -> &str {
        self.0.split_once(':').map_or("", |(r, _)| r)
    }

    #[must_use]
    pub fn action(&self) -> &str {
        self.0.split_once(':').map_or("", |(_, a)| a)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum PermissionError {
    #[error("permission must look like `resource:action` in lowercase snake_case")]
    Shape,
}

/// Seeded roles. Additional roles are data rows, not code.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum Role {
    SuperAdmin,
    Administrator,
    ContentManager,
    ContentEditor,
    ContentReviewer,
    Support,
    Analyst,
    Learner,
}

impl Role {
    #[must_use]
    pub fn code(self) -> &'static str {
        match self {
            Self::SuperAdmin => "super_admin",
            Self::Administrator => "administrator",
            Self::ContentManager => "content_manager",
            Self::ContentEditor => "content_editor",
            Self::ContentReviewer => "content_reviewer",
            Self::Support => "support",
            Self::Analyst => "analyst",
            Self::Learner => "learner",
        }
    }

    /// Permissions granted by the seed migration. The database is the source
    /// of truth at runtime; this list mirrors it for unit tests and for
    /// compiling default grants.
    #[must_use]
    pub fn seeded_permissions(self) -> &'static [&'static str] {
        match self {
            Self::SuperAdmin => &["*:*"],
            Self::Administrator => &[
                "users:read",
                "users:update",
                "users:suspend",
                "courses:read",
                "courses:update",
                "courses:publish",
                "lessons:read",
                "lessons:update",
                "lessons:publish",
                "analytics:read",
                "roles:read",
            ],
            Self::ContentManager => &[
                "courses:read",
                "courses:create",
                "courses:update",
                "courses:publish",
                "lessons:read",
                "lessons:create",
                "lessons:update",
                "lessons:publish",
                "media:upload",
                "media:delete",
            ],
            Self::ContentEditor => &[
                "courses:read",
                "lessons:read",
                "lessons:create",
                "lessons:update",
                "media:upload",
            ],
            Self::ContentReviewer => &[
                "courses:read",
                "lessons:read",
                "lessons:review",
                "media:read",
            ],
            Self::Support => &["users:read", "users:update"],
            Self::Analyst => &["analytics:read", "users:read", "courses:read"],
            Self::Learner => &[],
        }
    }
}

/// Everything the authorization decision needs about the caller.
#[derive(Debug, Clone, Default)]
pub struct Principal {
    pub user_id: Option<uuid::Uuid>,
    pub roles: BTreeSet<Role>,
    /// Extra permissions granted directly to the user (admin overrides).
    pub direct_permissions: BTreeSet<Permission>,
    pub is_authenticated: bool,
}

impl Principal {
    #[must_use]
    pub fn anonymous() -> Self {
        Self::default()
    }

    #[must_use]
    pub fn learner(user_id: uuid::Uuid) -> Self {
        let mut roles = BTreeSet::new();
        roles.insert(Role::Learner);
        Self {
            user_id: Some(user_id),
            roles,
            direct_permissions: BTreeSet::new(),
            is_authenticated: true,
        }
    }

    /// Whether the principal holds `permission`, via a role or a direct grant.
    ///
    /// Wildcards are honoured only for the super-admin `*:*` grant; a
    /// `resource:*` grant is supported because the database stores seeded
    /// permissions exactly as written.
    #[must_use]
    pub fn can(&self, permission: &Permission) -> bool {
        if !self.is_authenticated {
            return false;
        }
        let matches = |granted: &str| {
            granted == "*:*"
                || granted == permission.as_str()
                || granted == format!("{}:*", permission.resource())
        };
        self.direct_permissions.iter().any(|p| matches(p.as_str()))
            || self.roles.iter().any(|role| {
                role.seeded_permissions()
                    .iter()
                    .any(|granted| matches(granted))
            })
    }
}

/// Sensitive actions that must never be reachable by wildcard alone.
///
/// `*:*` is a super-admin grant, but even it must be paired with an explicit
/// role check for destructive account operations; this list is what the API
/// middleware consults.
pub fn requires_explicit_actor(permission: &Permission) -> bool {
    matches!(
        permission.as_str(),
        "users:delete" | "roles:manage" | "settings:update"
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    fn perm(s: &str) -> Permission {
        Permission::parse(s).unwrap()
    }

    #[test]
    fn permission_parsing() {
        assert_eq!(perm("courses:publish").resource(), "courses");
        assert_eq!(perm("courses:publish").action(), "publish");
        assert!(Permission::parse("Courses:Publish").is_err());
        assert!(Permission::parse("nopaction").is_err());
        assert!(Permission::parse(":action").is_err());
        assert!(Permission::parse("resource:").is_err());
        assert!(Permission::parse("9res:act").is_err());
    }

    #[test]
    fn anonymous_can_do_nothing() {
        assert!(!Principal::anonymous().can(&perm("courses:read")));
    }

    #[test]
    fn learner_has_no_admin_permissions() {
        let learner = Principal::learner(Uuid::now_v7());
        assert!(!learner.can(&perm("users:read")));
        assert!(!learner.can(&perm("courses:publish")));
    }

    #[test]
    fn editor_cannot_publish_but_manager_can() {
        let editor = Principal {
            is_authenticated: true,
            roles: [Role::ContentEditor].into(),
            ..Principal::default()
        };
        assert!(editor.can(&perm("lessons:update")));
        assert!(!editor.can(&perm("lessons:publish")));

        let manager = Principal {
            is_authenticated: true,
            roles: [Role::ContentManager].into(),
            ..Principal::default()
        };
        assert!(manager.can(&perm("lessons:publish")));
    }

    #[test]
    fn super_admin_wildcard_covers_everything() {
        let admin = Principal {
            is_authenticated: true,
            roles: [Role::SuperAdmin].into(),
            ..Principal::default()
        };
        assert!(admin.can(&perm("anything:at_all")));
    }

    #[test]
    fn direct_grant_is_scoped_to_its_resource() {
        let mut p = Principal::learner(Uuid::now_v7());
        p.direct_permissions.insert(perm("reports:export"));
        assert!(p.can(&perm("reports:export")));
        assert!(!p.can(&perm("reports:delete")));
        assert!(!p.can(&perm("users:export")));
    }

    #[test]
    fn role_seed_permissions_are_all_valid() {
        for role in [
            Role::SuperAdmin,
            Role::Administrator,
            Role::ContentManager,
            Role::ContentEditor,
            Role::ContentReviewer,
            Role::Support,
            Role::Analyst,
            Role::Learner,
        ] {
            for raw in role.seeded_permissions() {
                if *raw == "*:*" {
                    continue;
                }
                assert!(Permission::parse(raw).is_ok(), "{raw} from {}", role.code());
            }
        }
    }
}
