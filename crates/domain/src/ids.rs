use uuid::Uuid;

/// An identifier that has not been persisted yet.
///
/// Generates a UUID v7 (time-ordered) so B-tree inserts stay append-ish and
/// rows created in the same transaction keep a stable, human-sortable order.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct NewId(Uuid);

impl NewId {
    /// Allocate a new, globally unique, time-ordered identifier.
    #[must_use]
    pub fn generate() -> Self {
        Self(Uuid::now_v7())
    }

    /// Wrap an existing UUID (intended for tests and for adopting an
    /// identifier supplied by an external system).
    #[must_use]
    pub fn from_uuid(value: Uuid) -> Self {
        Self(value)
    }

    #[must_use]
    pub fn into_uuid(self) -> Uuid {
        self.0
    }

    #[must_use]
    pub fn as_uuid(&self) -> &Uuid {
        &self.0
    }
}

/// Stable key for idempotent client submissions (replays of offline queues).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct IdempotencyKey(Uuid);

impl IdempotencyKey {
    #[must_use]
    pub fn generate() -> Self {
        Self(Uuid::now_v7())
    }

    #[must_use]
    pub fn from_uuid(value: Uuid) -> Self {
        Self(value)
    }

    #[must_use]
    pub fn as_uuid(self) -> Uuid {
        self.0
    }
}
