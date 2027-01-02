-- Account completion, preferences, vocabulary and spaced-repetition slice.
-- Source of truth: docs/03-database/database-design.md §10.1, §10.2, §10.4, §10.6.
--
-- Deviations from the early design draft (documented in docs/adr/0009):
--   * `user_preferences.timezone` is added so daily goals and streaks follow
--     the learner's local calendar (PRD FR-AUTH-08 / §8.2).
--   * `rate_limit_counters` backs the auth rate limiter until Redis/Valkey is
--     wired as the shared store.
--   * `vocabulary_entries.level_id` is omitted because `language_levels` does
--     not exist yet (same policy as migration 0002).
--
-- Applied by sqlx::migrate! at startup. Never edit an applied migration.

CREATE TABLE user_preferences (
    user_id              uuid PRIMARY KEY,
    timezone             text NOT NULL DEFAULT 'Asia/Jakarta',
    daily_goal_minutes   smallint NOT NULL DEFAULT 15,
    new_cards_per_day    smallint NOT NULL DEFAULT 20,
    review_cards_per_day smallint NOT NULL DEFAULT 100,
    ui_locale            text NOT NULL DEFAULT 'id',
    theme                text NOT NULL DEFAULT 'system',
    reduced_motion       boolean NOT NULL DEFAULT false,
    audio_autoplay       boolean NOT NULL DEFAULT true,
    show_romanization    boolean NOT NULL DEFAULT true,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_preferences__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_preferences__timezone
        CHECK (length(btrim(timezone)) BETWEEN 1 AND 64),
    CONSTRAINT ck_user_preferences__daily_goal
        CHECK (daily_goal_minutes BETWEEN 5 AND 240),
    CONSTRAINT ck_user_preferences__new_cards
        CHECK (new_cards_per_day BETWEEN 0 AND 500),
    CONSTRAINT ck_user_preferences__review_cards
        CHECK (review_cards_per_day BETWEEN 0 AND 1000),
    CONSTRAINT ck_user_preferences__theme
        CHECK (theme IN ('system', 'light', 'dark')),
    CONSTRAINT ck_user_preferences__locale
        CHECK (ui_locale ~ '^[a-z]{2}(-[A-Z]{2})?$')
);

CREATE TABLE password_reset_tokens (
    id           uuid PRIMARY KEY,
    user_id      uuid NOT NULL,
    token_hash   bytea NOT NULL,
    requested_ip inet,
    issued_at    timestamptz NOT NULL DEFAULT now(),
    expires_at   timestamptz NOT NULL,
    consumed_at  timestamptz,

    CONSTRAINT fk_password_reset_tokens__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_password_reset_tokens__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_password_reset_tokens__expiry_after_issue
        CHECK (expires_at > issued_at)
);

CREATE INDEX ix_password_reset_tokens__user_id
    ON password_reset_tokens (user_id);

-- Fixed-window counters for the auth rate limiter. Ephemeral by design:
-- rows can be pruned at any time without losing business data.
CREATE TABLE rate_limit_counters (
    bucket_key        text PRIMARY KEY,
    window_started_at timestamptz NOT NULL,
    request_count     integer NOT NULL,

    CONSTRAINT ck_rate_limit_counters__bucket_key
        CHECK (length(bucket_key) BETWEEN 1 AND 200),
    CONSTRAINT ck_rate_limit_counters__request_count
        CHECK (request_count > 0)
);

CREATE TABLE vocabulary_entries (
    id                  uuid PRIMARY KEY,
    language_id         uuid NOT NULL,
    term                text NOT NULL,
    reading             text,
    romanization        text,
    part_of_speech      text,
    definition          text NOT NULL,
    definition_locale   text NOT NULL DEFAULT 'id',
    example_sentence    text,
    example_translation text,
    audio_media_id      uuid,
    created_by          uuid,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,

    CONSTRAINT fk_vocabulary_entries__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_vocabulary_entries__audio_media_id
        FOREIGN KEY (audio_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
    CONSTRAINT fk_vocabulary_entries__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_vocabulary_entries__term_length
        CHECK (length(btrim(term)) BETWEEN 1 AND 200),
    CONSTRAINT ck_vocabulary_entries__definition_length
        CHECK (length(btrim(definition)) BETWEEN 1 AND 2000),
    CONSTRAINT ck_vocabulary_entries__definition_locale
        CHECK (definition_locale ~ '^[a-z]{2}(-[A-Z]{2})?$')
);

-- Expression index plus partial predicate; see database-design.md §10.4.
CREATE UNIQUE INDEX uq_vocabulary_entries__language_term
    ON vocabulary_entries (language_id, lower(term), coalesce(lower(reading), ''))
    WHERE deleted_at IS NULL;
CREATE INDEX ix_vocabulary_entries__language_id
    ON vocabulary_entries (language_id);

CREATE TABLE user_vocabulary (
    id                  uuid PRIMARY KEY,
    user_id             uuid NOT NULL,
    vocabulary_entry_id uuid NOT NULL,
    language_id         uuid NOT NULL,
    source              text NOT NULL DEFAULT 'lesson',
    first_seen_at       timestamptz NOT NULL DEFAULT now(),
    last_seen_at        timestamptz,
    mastery_level       smallint NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,

    CONSTRAINT fk_user_vocabulary__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_vocabulary__vocabulary_entry_id
        FOREIGN KEY (vocabulary_entry_id) REFERENCES vocabulary_entries (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_vocabulary__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_vocabulary__source
        CHECK (source IN ('lesson', 'manual', 'import')),
    CONSTRAINT ck_user_vocabulary__mastery
        CHECK (mastery_level BETWEEN 0 AND 5),
    CONSTRAINT ck_user_vocabulary__last_seen_after_first
        CHECK (last_seen_at IS NULL OR last_seen_at >= first_seen_at)
);

-- One live vocabulary row per learner and entry, so a repeated lesson never
-- creates duplicate cards.
CREATE UNIQUE INDEX uq_user_vocabulary__user_entry
    ON user_vocabulary (user_id, vocabulary_entry_id)
    WHERE deleted_at IS NULL;
CREATE INDEX ix_user_vocabulary__user_id
    ON user_vocabulary (user_id);

CREATE TABLE review_cards (
    id                 uuid PRIMARY KEY,
    user_vocabulary_id uuid NOT NULL,
    user_id            uuid NOT NULL,
    algorithm          text NOT NULL DEFAULT 'sm2',
    ease_factor        numeric(4,2) NOT NULL DEFAULT 2.50,
    interval_days      integer NOT NULL DEFAULT 0,
    repetitions        integer NOT NULL DEFAULT 0,
    lapses             integer NOT NULL DEFAULT 0,
    due_at             timestamptz NOT NULL DEFAULT now(),
    last_reviewed_at   timestamptz,
    suspended_at       timestamptz,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_cards__user_vocabulary_id
        FOREIGN KEY (user_vocabulary_id) REFERENCES user_vocabulary (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_review_cards__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_review_cards__user_vocabulary UNIQUE (user_vocabulary_id),
    CONSTRAINT ck_review_cards__algorithm CHECK (algorithm IN ('sm2')),
    CONSTRAINT ck_review_cards__ease_range
        CHECK (ease_factor BETWEEN 1.30 AND 3.00),
    CONSTRAINT ck_review_cards__interval_range
        CHECK (interval_days BETWEEN 0 AND 3650),
    CONSTRAINT ck_review_cards__repetitions
        CHECK (repetitions BETWEEN 0 AND 10000),
    CONSTRAINT ck_review_cards__lapses_nonnegative CHECK (lapses >= 0),
    CONSTRAINT ck_review_cards__reviewed_consistency
        CHECK (repetitions = 0 OR last_reviewed_at IS NOT NULL)
);

CREATE INDEX ix_review_cards__user_due
    ON review_cards (user_id, due_at)
    WHERE suspended_at IS NULL;

CREATE TABLE review_schedules (
    id             uuid PRIMARY KEY,
    review_card_id uuid NOT NULL,
    user_id        uuid NOT NULL,
    due_date       date NOT NULL,
    due_at         timestamptz NOT NULL,
    priority       smallint NOT NULL DEFAULT 100,
    status         text NOT NULL DEFAULT 'pending',
    served_at      timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_schedules__review_card_id
        FOREIGN KEY (review_card_id) REFERENCES review_cards (id) ON DELETE CASCADE,
    CONSTRAINT fk_review_schedules__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_review_schedules__card_date
        UNIQUE (review_card_id, due_date),
    CONSTRAINT ck_review_schedules__priority
        CHECK (priority BETWEEN 0 AND 1000),
    CONSTRAINT ck_review_schedules__status CHECK (status IN (
        'pending', 'served', 'completed', 'skipped', 'expired')),
    CONSTRAINT ck_review_schedules__date_matches_due_at
        CHECK (due_date = (due_at AT TIME ZONE 'UTC')::date)
);

CREATE INDEX ix_review_schedules__user_due
    ON review_schedules (user_id, due_date)
    WHERE status = 'pending';

CREATE TABLE review_history (
    id                   uuid PRIMARY KEY,
    review_card_id       uuid NOT NULL,
    user_id              uuid NOT NULL,
    review_schedule_id   uuid,
    grade                smallint NOT NULL,
    reviewed_at          timestamptz NOT NULL DEFAULT now(),
    response_ms          integer,
    interval_before_days integer NOT NULL,
    interval_after_days  integer NOT NULL,
    ease_before          numeric(4,2) NOT NULL,
    ease_after           numeric(4,2) NOT NULL,
    created_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_history__review_card_id
        FOREIGN KEY (review_card_id) REFERENCES review_cards (id) ON DELETE CASCADE,
    CONSTRAINT fk_review_history__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_review_history__review_schedule_id
        FOREIGN KEY (review_schedule_id) REFERENCES review_schedules (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_review_history__grade CHECK (grade BETWEEN 0 AND 5),
    CONSTRAINT ck_review_history__intervals CHECK (
        interval_before_days >= 0 AND interval_after_days >= 0),
    CONSTRAINT ck_review_history__ease_range CHECK (
        ease_before BETWEEN 1.30 AND 3.00 AND ease_after BETWEEN 1.30 AND 3.00),
    CONSTRAINT ck_review_history__response_nonnegative
        CHECK (response_ms IS NULL OR response_ms >= 0)
);

CREATE INDEX ix_review_history__user_reviewed
    ON review_history (user_id, reviewed_at DESC);

CREATE TRIGGER trg_user_preferences__set_updated_at
    BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_vocabulary_entries__set_updated_at
    BEFORE UPDATE ON vocabulary_entries
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_vocabulary__set_updated_at
    BEFORE UPDATE ON user_vocabulary
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_review_cards__set_updated_at
    BEFORE UPDATE ON review_cards
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_review_schedules__set_updated_at
    BEFORE UPDATE ON review_schedules
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Review history is the audit trail of SM-2 decisions; it is append-only.
CREATE TRIGGER trg_review_history__no_update
    BEFORE UPDATE ON review_history
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_review_history__no_delete
    BEFORE DELETE ON review_history
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
