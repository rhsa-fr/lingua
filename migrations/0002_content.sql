-- Content slice: the catalog, lesson versions and exercises the learner UI
-- reads. Source of truth: docs/03-database/database-design.md §10.3-10.4.
--
-- Deliberate subset: level tables (level_frameworks/language_levels) and
-- content_revisions land with the editorial-review slice, so `level_id` and
-- `content_revision_id` are omitted here instead of pointing at tables that do
-- not exist. Every remaining constraint is copied from the design document.
--
-- Applied by sqlx::migrate! at startup. Never edit an applied migration.

CREATE TABLE languages (
    id             uuid PRIMARY KEY,
    code           text NOT NULL,
    name_en        text NOT NULL,
    name_native    text NOT NULL,
    script         text,
    text_direction text NOT NULL DEFAULT 'ltr',
    is_active      boolean NOT NULL DEFAULT true,
    sort_order     smallint NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_languages__code UNIQUE (code),
    CONSTRAINT ck_languages__code_format
        CHECK (code ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
    CONSTRAINT ck_languages__text_direction
        CHECK (text_direction IN ('ltr', 'rtl')),
    CONSTRAINT ck_languages__sort_nonnegative CHECK (sort_order >= 0)
);

CREATE TABLE media_assets (
    id              uuid PRIMARY KEY,
    storage_key     text NOT NULL,
    media_type      text NOT NULL,
    mime_type       text NOT NULL,
    byte_size       bigint NOT NULL,
    checksum_sha256 bytea,
    duration_ms     integer,
    width           integer,
    height          integer,
    alt_text        text,
    language_id     uuid,
    uploaded_by     uuid,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    deleted_at      timestamptz,

    CONSTRAINT uq_media_assets__storage_key UNIQUE (storage_key),
    CONSTRAINT fk_media_assets__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE SET NULL,
    CONSTRAINT fk_media_assets__uploaded_by
        FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_media_assets__media_type
        CHECK (media_type IN ('audio', 'image', 'video', 'document')),
    CONSTRAINT ck_media_assets__byte_size
        CHECK (byte_size > 0 AND byte_size <= 26214400),
    CONSTRAINT ck_media_assets__duration_positive
        CHECK (duration_ms IS NULL OR duration_ms > 0),
    CONSTRAINT ck_media_assets__audio_has_duration
        CHECK (media_type <> 'audio' OR duration_ms IS NOT NULL),
    CONSTRAINT ck_media_assets__dimensions
        CHECK ((width IS NULL AND height IS NULL) OR (width > 0 AND height > 0)),
    CONSTRAINT ck_media_assets__image_has_dimensions
        CHECK (media_type <> 'image' OR (width IS NOT NULL AND height IS NOT NULL))
);

CREATE TABLE learning_paths (
    id           uuid PRIMARY KEY,
    language_id  uuid NOT NULL,
    slug         text NOT NULL,
    title        text NOT NULL,
    description  text,
    status       text NOT NULL DEFAULT 'draft',
    published_at timestamptz,
    created_by   uuid,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    deleted_at   timestamptz,

    CONSTRAINT fk_learning_paths__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_learning_paths__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_learning_paths__slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_learning_paths__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_learning_paths__published_at_consistency
        CHECK ((status = 'published') = (published_at IS NOT NULL))
);

CREATE TABLE courses (
    id                uuid PRIMARY KEY,
    learning_path_id  uuid,
    language_id       uuid NOT NULL,
    slug              text NOT NULL,
    title             text NOT NULL,
    subtitle          text,
    description       text,
    cover_media_id    uuid,
    estimated_minutes integer,
    status            text NOT NULL DEFAULT 'draft',
    published_at      timestamptz,
    created_by        uuid,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT fk_courses__learning_path_id
        FOREIGN KEY (learning_path_id) REFERENCES learning_paths (id) ON DELETE SET NULL,
    CONSTRAINT fk_courses__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_courses__cover_media_id
        FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
    CONSTRAINT fk_courses__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_courses__id_language UNIQUE (id, language_id),
    CONSTRAINT ck_courses__slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_courses__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_courses__published_at_consistency
        CHECK ((status = 'published') = (published_at IS NOT NULL)),
    CONSTRAINT ck_courses__estimated_minutes
        CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)
);

CREATE TABLE units (
    id                uuid PRIMARY KEY,
    course_id         uuid NOT NULL,
    slug              text NOT NULL,
    title             text NOT NULL,
    description       text,
    sort_order        integer NOT NULL DEFAULT 0,
    estimated_minutes integer,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT fk_units__course_id
        FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
    CONSTRAINT uq_units__course_slug UNIQUE (course_id, slug),
    CONSTRAINT ck_units__slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_units__sort_nonnegative CHECK (sort_order >= 0)
);

CREATE TABLE lessons (
    id                 uuid PRIMARY KEY,
    unit_id            uuid NOT NULL,
    language_id        uuid NOT NULL,
    slug               text NOT NULL,
    title              text NOT NULL,
    lesson_type        text NOT NULL DEFAULT 'standard',
    sort_order         integer NOT NULL DEFAULT 0,
    status             text NOT NULL DEFAULT 'draft',
    current_version_id uuid,
    estimated_minutes  smallint NOT NULL DEFAULT 10,
    created_by         uuid,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    deleted_at         timestamptz,

    CONSTRAINT fk_lessons__unit_id
        FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE,
    CONSTRAINT fk_lessons__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_lessons__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_lessons__unit_slug UNIQUE (unit_id, slug),
    CONSTRAINT ck_lessons__slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_lessons__lesson_type CHECK (lesson_type IN (
        'standard', 'review', 'quiz', 'placement', 'story')),
    CONSTRAINT ck_lessons__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_lessons__estimated_minutes
        CHECK (estimated_minutes BETWEEN 1 AND 240),
    CONSTRAINT ck_lessons__published_needs_version
        CHECK (status <> 'published' OR current_version_id IS NOT NULL)
);

CREATE TABLE lesson_versions (
    id                uuid PRIMARY KEY,
    lesson_id         uuid NOT NULL,
    version_number    integer NOT NULL,
    title             text NOT NULL,
    summary           text,
    objectives        jsonb NOT NULL DEFAULT '[]'::jsonb,
    objectives_schema_version smallint NOT NULL DEFAULT 1,
    content_checksum  bytea NOT NULL,
    estimated_minutes smallint,
    created_by        uuid,
    created_at        timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_versions__lesson_id
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_versions__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_lesson_versions__lesson_number UNIQUE (lesson_id, version_number),
    CONSTRAINT uq_lesson_versions__id_lesson UNIQUE (id, lesson_id),
    CONSTRAINT ck_lesson_versions__version_positive CHECK (version_number >= 1),
    CONSTRAINT ck_lesson_versions__objectives_array
        CHECK (jsonb_typeof(objectives) = 'array'),
    CONSTRAINT ck_lesson_versions__objectives_schema
        CHECK (objectives_schema_version >= 1),
    CONSTRAINT ck_lesson_versions__estimated_minutes
        CHECK (estimated_minutes IS NULL OR estimated_minutes BETWEEN 1 AND 240)
);

-- Composite FK: the version a lesson points at must belong to that lesson.
ALTER TABLE lessons
    ADD CONSTRAINT fk_lessons__current_version
    FOREIGN KEY (current_version_id, id)
    REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT;

CREATE TABLE lesson_blocks (
    id                     uuid PRIMARY KEY,
    lesson_version_id      uuid NOT NULL,
    block_type             text NOT NULL,
    sort_order             integer NOT NULL,
    payload                jsonb NOT NULL DEFAULT '{}'::jsonb,
    payload_schema_version smallint NOT NULL,
    created_at             timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_blocks__lesson_version_id
        FOREIGN KEY (lesson_version_id) REFERENCES lesson_versions (id) ON DELETE CASCADE,
    CONSTRAINT uq_lesson_blocks__version_order
        UNIQUE (lesson_version_id, sort_order),
    CONSTRAINT ck_lesson_blocks__block_type CHECK (block_type IN (
        'text', 'dialogue', 'grammar_note', 'vocabulary_list',
        'exercise_group', 'media', 'audio', 'pronunciation')),
    CONSTRAINT ck_lesson_blocks__sort_nonnegative CHECK (sort_order >= 0),
    CONSTRAINT ck_lesson_blocks__payload_object
        CHECK (jsonb_typeof(payload) = 'object'),
    CONSTRAINT ck_lesson_blocks__schema_version
        CHECK (payload_schema_version >= 1)
);

CREATE TABLE exercises (
    id                    uuid PRIMARY KEY,
    lesson_version_id     uuid NOT NULL,
    lesson_block_id       uuid,
    exercise_type         text NOT NULL,
    prompt                text NOT NULL,
    config                jsonb NOT NULL DEFAULT '{}'::jsonb,
    config_schema_version smallint NOT NULL,
    points                smallint NOT NULL DEFAULT 10,
    sort_order            integer NOT NULL DEFAULT 0,
    created_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_exercises__lesson_version_id
        FOREIGN KEY (lesson_version_id) REFERENCES lesson_versions (id) ON DELETE CASCADE,
    CONSTRAINT fk_exercises__lesson_block_id
        FOREIGN KEY (lesson_block_id) REFERENCES lesson_blocks (id) ON DELETE CASCADE,
    CONSTRAINT ck_exercises__exercise_type CHECK (exercise_type IN (
        'multiple_choice', 'translate', 'fill_blank', 'listen_select',
        'speak_repeat', 'match_pairs', 'order_tokens', 'type_answer')),
    CONSTRAINT ck_exercises__points CHECK (points BETWEEN 1 AND 100),
    CONSTRAINT ck_exercises__sort_nonnegative CHECK (sort_order >= 0),
    CONSTRAINT ck_exercises__config_object CHECK (jsonb_typeof(config) = 'object'),
    CONSTRAINT ck_exercises__config_schema CHECK (config_schema_version >= 1),
    CONSTRAINT ck_exercises__prompt_length
        CHECK (length(btrim(prompt)) BETWEEN 1 AND 2000)
);

CREATE TABLE exercise_options (
    id           uuid PRIMARY KEY,
    exercise_id  uuid NOT NULL,
    label        text NOT NULL,
    option_value text NOT NULL,
    is_correct   boolean NOT NULL DEFAULT false,
    sort_order   integer NOT NULL DEFAULT 0,
    created_at   timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_exercise_options__exercise_id
        FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE,
    CONSTRAINT uq_exercise_options__exercise_order
        UNIQUE (exercise_id, sort_order),
    CONSTRAINT ck_exercise_options__label_length
        CHECK (length(btrim(label)) BETWEEN 1 AND 500),
    CONSTRAINT ck_exercise_options__sort_nonnegative CHECK (sort_order >= 0)
);

-- A language the learner is currently studying. `language_levels` does not
-- exist yet, so `target_level_id` arrives with the level slice.
CREATE TABLE user_learning_languages (
    id          uuid PRIMARY KEY,
    user_id     uuid NOT NULL,
    language_id uuid NOT NULL,
    status      text NOT NULL DEFAULT 'active',
    started_at  timestamptz NOT NULL DEFAULT now(),
    ended_at    timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_learning_languages__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_learning_languages__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_learning_languages__status
        CHECK (status IN ('active', 'paused', 'completed', 'dropped')),
    CONSTRAINT ck_user_learning_languages__ended_at_consistency
        CHECK ((status IN ('completed', 'dropped')) = (ended_at IS NOT NULL)),
    CONSTRAINT ck_user_learning_languages__ended_after_started
        CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- One active language row per learner; enrollment and streak code relies on it.
CREATE UNIQUE INDEX uq_user_learning_languages__active
    ON user_learning_languages (user_id, language_id)
    WHERE status = 'active';

-- Published content never reveals answers through `exercise_options.is_correct`;
-- append-only triggers make regrading history impossible to rewrite (§6.2).
CREATE OR REPLACE FUNCTION prevent_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION
        'Tabel % bersifat append-only: % ditolak', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_lesson_versions__no_update
    BEFORE UPDATE ON lesson_versions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_lesson_versions__no_delete
    BEFORE DELETE ON lesson_versions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_lesson_blocks__no_update
    BEFORE UPDATE ON lesson_blocks
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_lesson_blocks__no_delete
    BEFORE DELETE ON lesson_blocks
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_exercises__no_update
    BEFORE UPDATE ON exercises
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_exercises__no_delete
    BEFORE DELETE ON exercises
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_exercise_options__no_update
    BEFORE UPDATE ON exercise_options
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_exercise_options__no_delete
    BEFORE DELETE ON exercise_options
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_languages__set_updated_at
    BEFORE UPDATE ON languages
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_media_assets__set_updated_at
    BEFORE UPDATE ON media_assets
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_learning_paths__set_updated_at
    BEFORE UPDATE ON learning_paths
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_courses__set_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_units__set_updated_at
    BEFORE UPDATE ON units
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_lessons__set_updated_at
    BEFORE UPDATE ON lessons
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_learning_languages__set_updated_at
    BEFORE UPDATE ON user_learning_languages
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
