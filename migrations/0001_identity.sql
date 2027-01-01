-- Identity slice: the tables the auth use cases read and write.
-- Source of truth: docs/03-database/database-design.md §10.2. Every table,
-- constraint and index below is copied from there; the full schema lands in
-- later migrations as each vertical slice needs it.
--
-- Applied by sqlx::migrate! at startup (see crates/infrastructure). Never edit
-- an applied migration: add a new numbered file instead.

CREATE TABLE users (
    id                uuid PRIMARY KEY,
    email             text NOT NULL,
    email_normalized  text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
    password_hash     text,
    status            text NOT NULL DEFAULT 'pending_verification',
    email_verified_at timestamptz,
    last_login_at     timestamptz,
    failed_login_count smallint NOT NULL DEFAULT 0,
    locked_until      timestamptz,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT ck_users__email_format
        CHECK (position('@' IN email) > 1 AND length(email) <= 320),
    CONSTRAINT ck_users__status CHECK (status IN (
        'pending_verification', 'active', 'suspended', 'deleted')),
    CONSTRAINT ck_users__password_hash_length
        CHECK (password_hash IS NULL OR length(password_hash) >= 20),
    CONSTRAINT ck_users__verified_implies_timestamp
        CHECK (status <> 'active' OR email_verified_at IS NOT NULL),
    CONSTRAINT ck_users__failed_login_nonnegative CHECK (failed_login_count >= 0),
    CONSTRAINT ck_users__deleted_at_consistency
        CHECK ((deleted_at IS NOT NULL) = (status = 'deleted'))
);

-- Partial unique index over the generated column: soft-deleted rows keep their
-- email history without blocking re-registration of the same address.
CREATE UNIQUE INDEX uq_users__email_normalized
    ON users (email_normalized)
    WHERE deleted_at IS NULL;

CREATE TABLE user_profiles (
    user_id         uuid PRIMARY KEY,
    display_name    text NOT NULL,
    avatar_media_id uuid,
    bio             text,
    country_code    char(2),
    birth_year      smallint,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_profiles__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_profiles__display_name_length
        CHECK (length(btrim(display_name)) BETWEEN 1 AND 80),
    CONSTRAINT ck_user_profiles__bio_length
        CHECK (bio IS NULL OR length(bio) <= 1000),
    CONSTRAINT ck_user_profiles__country_code
        CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
    CONSTRAINT ck_user_profiles__birth_year
        CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100)
);

CREATE TABLE sessions (
    id               uuid PRIMARY KEY,
    user_id          uuid NOT NULL,
    token_hash       bytea NOT NULL,
    ip_address       inet,
    user_agent       text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    last_seen_at     timestamptz NOT NULL DEFAULT now(),
    expires_at       timestamptz NOT NULL,
    revoked_at       timestamptz,
    revoke_reason    text,

    CONSTRAINT fk_sessions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_sessions__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_sessions__expiry_after_creation CHECK (expires_at > created_at),
    CONSTRAINT ck_sessions__revoke_reason CHECK (revoke_reason IS NULL OR revoke_reason IN (
        'logout', 'password_change', 'admin_revoke', 'suspicious_activity', 'expired'))
);

CREATE TABLE refresh_tokens (
    id             uuid PRIMARY KEY,
    user_id        uuid NOT NULL,
    session_id     uuid,
    family_id      uuid NOT NULL,
    token_hash     bytea NOT NULL,
    issued_at      timestamptz NOT NULL DEFAULT now(),
    expires_at     timestamptz NOT NULL,
    used_at        timestamptz,
    revoked_at     timestamptz,
    replaced_by_id uuid,
    device_label   text,

    CONSTRAINT fk_refresh_tokens__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_refresh_tokens__session_id
        FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE SET NULL,
    CONSTRAINT fk_refresh_tokens__replaced_by_id
        FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL,
    CONSTRAINT uq_refresh_tokens__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_refresh_tokens__expiry_after_issue CHECK (expires_at > issued_at),
    CONSTRAINT ck_refresh_tokens__no_self_replacement
        CHECK (replaced_by_id IS NULL OR replaced_by_id <> id)
);

CREATE INDEX ix_refresh_tokens__family_id ON refresh_tokens (family_id);
CREATE INDEX ix_refresh_tokens__user_id ON refresh_tokens (user_id);

CREATE TABLE email_verifications (
    id          uuid PRIMARY KEY,
    user_id     uuid NOT NULL,
    email       text NOT NULL,
    token_hash  bytea NOT NULL,
    issued_at   timestamptz NOT NULL DEFAULT now(),
    expires_at  timestamptz NOT NULL,
    consumed_at timestamptz,

    CONSTRAINT fk_email_verifications__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_email_verifications__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_email_verifications__expiry_after_issue CHECK (expires_at > issued_at)
);

-- updated_at is maintained by the database, never by a query (§4.3). The
-- function is created once and reused by every table that has updated_at.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW IS DISTINCT FROM OLD THEN
        NEW.updated_at := now();
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users__set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_user_profiles__set_updated_at
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
