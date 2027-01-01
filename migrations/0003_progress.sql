-- Progress and gamification slice: enrollment, attempts, completion, XP ledger,
-- streaks. Source of truth: docs/03-database/database-design.md §6, §10.5, §10.7.
--
-- XP is a ledger: `xp_transactions` is append-only and the total is an aggregate
-- (`user_xp_totals`). Corrections append rows; they never edit history.

CREATE TABLE course_enrollments (
    id                        uuid PRIMARY KEY,
    user_id                   uuid NOT NULL,
    course_id                 uuid NOT NULL,
    user_learning_language_id uuid NOT NULL,
    status                    text NOT NULL DEFAULT 'active',
    enrolled_at               timestamptz NOT NULL DEFAULT now(),
    last_activity_at          timestamptz,
    completed_at              timestamptz,
    completed_lessons         integer NOT NULL DEFAULT 0,
    total_lessons             integer NOT NULL DEFAULT 0,
    progress_basis_points     integer NOT NULL DEFAULT 0,
    created_at                timestamptz NOT NULL DEFAULT now(),
    updated_at                timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_course_enrollments__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_course_enrollments__course_id
        FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_course_enrollments__user_learning_language_id
        FOREIGN KEY (user_learning_language_id)
        REFERENCES user_learning_languages (id) ON DELETE CASCADE,
    CONSTRAINT ck_course_enrollments__status
        CHECK (status IN ('active', 'completed', 'dropped')),
    CONSTRAINT ck_course_enrollments__counts CHECK (
        completed_lessons >= 0 AND total_lessons >= 0
        AND completed_lessons <= total_lessons),
    CONSTRAINT ck_course_enrollments__progress_range
        CHECK (progress_basis_points BETWEEN 0 AND 10000),
    CONSTRAINT ck_course_enrollments__completed_at_consistency
        CHECK ((status = 'completed') = (completed_at IS NOT NULL))
);

-- Enrolling twice is a no-op instead of a duplicate row; the use case depends
-- on this for idempotent POST /courses/{id}/enroll.
CREATE UNIQUE INDEX uq_course_enrollments__user_course
    ON course_enrollments (user_id, course_id);

CREATE TABLE lesson_attempts (
    id                 uuid PRIMARY KEY,
    user_id            uuid NOT NULL,
    lesson_id          uuid NOT NULL,
    lesson_version_id  uuid NOT NULL,
    enrollment_id      uuid,
    status             text NOT NULL DEFAULT 'in_progress',
    started_at         timestamptz NOT NULL DEFAULT now(),
    submitted_at       timestamptz,
    score_points       integer,
    max_points         integer NOT NULL DEFAULT 0,
    score_basis_points integer,
    duration_ms        integer,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_attempts__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_attempts__enrollment_id
        FOREIGN KEY (enrollment_id) REFERENCES course_enrollments (id)
        ON DELETE SET NULL,
    CONSTRAINT fk_lesson_attempts__version_lesson
        FOREIGN KEY (lesson_version_id, lesson_id)
        REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT,
    CONSTRAINT uq_lesson_attempts__id_user UNIQUE (id, user_id),
    CONSTRAINT ck_lesson_attempts__status
        CHECK (status IN ('in_progress', 'submitted', 'abandoned', 'expired')),
    CONSTRAINT ck_lesson_attempts__submitted_at_consistency
        CHECK ((status = 'submitted') = (submitted_at IS NOT NULL)),
    CONSTRAINT ck_lesson_attempts__score_nonnegative
        CHECK (score_points IS NULL OR score_points >= 0),
    CONSTRAINT ck_lesson_attempts__max_points_nonnegative CHECK (max_points >= 0),
    CONSTRAINT ck_lesson_attempts__score_within_max
        CHECK (score_points IS NULL OR score_points <= max_points),
    CONSTRAINT ck_lesson_attempts__score_basis_range
        CHECK (score_basis_points IS NULL OR score_basis_points BETWEEN 0 AND 10000),
    CONSTRAINT ck_lesson_attempts__duration_nonnegative
        CHECK (duration_ms IS NULL OR duration_ms >= 0),
    CONSTRAINT ck_lesson_attempts__submitted_has_score
        CHECK (status <> 'submitted' OR (score_points IS NOT NULL
                                         AND score_basis_points IS NOT NULL))
);

CREATE TABLE exercise_attempts (
    id                    uuid PRIMARY KEY,
    lesson_attempt_id     uuid NOT NULL,
    user_id               uuid NOT NULL,
    exercise_id           uuid NOT NULL,
    attempt_number        smallint NOT NULL DEFAULT 1,
    answer                jsonb NOT NULL DEFAULT '{}'::jsonb,
    answer_schema_version smallint NOT NULL DEFAULT 1,
    is_correct            boolean,
    awarded_points        integer NOT NULL DEFAULT 0,
    response_ms           integer,
    answered_at           timestamptz NOT NULL DEFAULT now(),
    created_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_exercise_attempts__attempt_user
        FOREIGN KEY (lesson_attempt_id, user_id)
        REFERENCES lesson_attempts (id, user_id) ON DELETE CASCADE,
    CONSTRAINT fk_exercise_attempts__exercise_id
        FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE RESTRICT,
    CONSTRAINT uq_exercise_attempts__attempt_exercise_number
        UNIQUE (lesson_attempt_id, exercise_id, attempt_number),
    CONSTRAINT ck_exercise_attempts__attempt_number
        CHECK (attempt_number BETWEEN 1 AND 50),
    CONSTRAINT ck_exercise_attempts__answer_object
        CHECK (jsonb_typeof(answer) = 'object'),
    CONSTRAINT ck_exercise_attempts__answer_schema
        CHECK (answer_schema_version >= 1),
    CONSTRAINT ck_exercise_attempts__awarded_nonnegative
        CHECK (awarded_points >= 0),
    CONSTRAINT ck_exercise_attempts__response_nonnegative
        CHECK (response_ms IS NULL OR response_ms >= 0)
);

CREATE TABLE lesson_completions (
    id                  uuid PRIMARY KEY,
    user_id             uuid NOT NULL,
    lesson_attempt_id   uuid NOT NULL,
    lesson_id           uuid NOT NULL,
    lesson_version_id   uuid NOT NULL,
    enrollment_id       uuid,
    is_first_completion boolean NOT NULL,
    completed_at        timestamptz NOT NULL DEFAULT now(),
    created_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_completions__attempt_user
        FOREIGN KEY (lesson_attempt_id, user_id)
        REFERENCES lesson_attempts (id, user_id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_completions__version_lesson
        FOREIGN KEY (lesson_version_id, lesson_id)
        REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT,
    CONSTRAINT fk_lesson_completions__enrollment_id
        FOREIGN KEY (enrollment_id) REFERENCES course_enrollments (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_lesson_completions__attempt UNIQUE (lesson_attempt_id)
);

CREATE UNIQUE INDEX uq_lesson_completions__first
    ON lesson_completions (user_id, lesson_id)
    WHERE is_first_completion;

CREATE TABLE user_activity_logs (
    id                 uuid PRIMARY KEY,
    user_id            uuid NOT NULL,
    activity_date      date NOT NULL,
    lessons_completed  integer NOT NULL DEFAULT 0,
    exercises_answered integer NOT NULL DEFAULT 0,
    reviews_completed  integer NOT NULL DEFAULT 0,
    study_minutes      integer NOT NULL DEFAULT 0,
    xp_earned          integer NOT NULL DEFAULT 0,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_activity_logs__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_user_activity_logs__user_date UNIQUE (user_id, activity_date),
    CONSTRAINT ck_user_activity_logs__counts CHECK (
        lessons_completed >= 0 AND exercises_answered >= 0
        AND reviews_completed >= 0 AND study_minutes >= 0)
);

CREATE TABLE xp_transactions (
    id                      uuid PRIMARY KEY,
    user_id                 uuid NOT NULL,
    amount                  integer NOT NULL,
    reason                  text NOT NULL,
    source_type             text NOT NULL,
    source_id               uuid,
    idempotency_key         text NOT NULL,
    metadata                jsonb NOT NULL DEFAULT '{}'::jsonb,
    metadata_schema_version smallint NOT NULL DEFAULT 1,
    created_at              timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_xp_transactions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uq_xp_transactions__idempotency_key
        UNIQUE (idempotency_key),
    CONSTRAINT ck_xp_transactions__amount_nonzero CHECK (amount <> 0),
    CONSTRAINT ck_xp_transactions__amount_range CHECK (amount BETWEEN -10000 AND 10000),
    CONSTRAINT ck_xp_transactions__reason CHECK (reason IN (
        'lesson_completion', 'exercise_correct', 'review_completed',
        'daily_goal', 'streak_bonus', 'achievement_unlocked',
        'admin_adjustment', 'penalty', 'refund')),
    CONSTRAINT ck_xp_transactions__source_type CHECK (source_type IN (
        'lesson_attempt', 'exercise_attempt', 'lesson_completion',
        'review_history', 'user_achievement', 'admin', 'system')),
    CONSTRAINT ck_xp_transactions__idempotency_key_length
        CHECK (length(idempotency_key) BETWEEN 16 AND 200),
    CONSTRAINT ck_xp_transactions__source_id_required
        CHECK (source_id IS NOT NULL OR source_type IN ('admin', 'system')),
    CONSTRAINT ck_xp_transactions__metadata_object
        CHECK (jsonb_typeof(metadata) = 'object'),
    CONSTRAINT ck_xp_transactions__schema_version
        CHECK (metadata_schema_version >= 1)
);

CREATE TRIGGER trg_xp_transactions__no_update
    BEFORE UPDATE ON xp_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_xp_transactions__no_delete
    BEFORE DELETE ON xp_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_lesson_completions__no_update
    BEFORE UPDATE ON lesson_completions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
CREATE TRIGGER trg_lesson_completions__no_delete
    BEFORE DELETE ON lesson_completions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TABLE user_xp_totals (
    user_id             uuid PRIMARY KEY,
    total_xp            bigint NOT NULL DEFAULT 0,
    lifetime_earned     bigint NOT NULL DEFAULT 0,
    level               integer NOT NULL DEFAULT 1,
    last_transaction_at timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_xp_totals__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_xp_totals__total_nonnegative CHECK (total_xp >= 0),
    CONSTRAINT ck_user_xp_totals__lifetime_nonnegative CHECK (lifetime_earned >= 0),
    CONSTRAINT ck_user_xp_totals__total_not_above_lifetime
        CHECK (total_xp <= lifetime_earned),
    CONSTRAINT ck_user_xp_totals__level_positive CHECK (level >= 1)
);

CREATE TABLE user_streaks (
    user_id             uuid PRIMARY KEY,
    current_streak_days integer NOT NULL DEFAULT 0,
    longest_streak_days integer NOT NULL DEFAULT 0,
    last_activity_date  date,
    streak_started_on   date,
    grace_days_used     smallint NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_streaks__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_streaks__current_nonnegative CHECK (current_streak_days >= 0),
    CONSTRAINT ck_user_streaks__longest_nonnegative CHECK (longest_streak_days >= 0),
    CONSTRAINT ck_user_streaks__current_not_above_longest
        CHECK (current_streak_days <= longest_streak_days),
    CONSTRAINT ck_user_streaks__grace_days
        CHECK (grace_days_used BETWEEN 0 AND 31),
    CONSTRAINT ck_user_streaks__started_consistency
        CHECK ((current_streak_days = 0) OR (streak_started_on IS NOT NULL))
);

CREATE INDEX ix_course_enrollments__user_id ON course_enrollments (user_id);
CREATE INDEX ix_lesson_attempts__user_id ON lesson_attempts (user_id);
CREATE INDEX ix_lesson_attempts__lesson_id ON lesson_attempts (lesson_id);
CREATE INDEX ix_exercise_attempts__user_id ON exercise_attempts (user_id);
CREATE INDEX ix_xp_transactions__user_created
    ON xp_transactions (user_id, created_at DESC);
CREATE INDEX ix_lessons__unit_order ON lessons (unit_id, sort_order, id);

CREATE TRIGGER trg_course_enrollments__set_updated_at
    BEFORE UPDATE ON course_enrollments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_lesson_attempts__set_updated_at
    BEFORE UPDATE ON lesson_attempts
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_activity_logs__set_updated_at
    BEFORE UPDATE ON user_activity_logs
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_xp_totals__set_updated_at
    BEFORE UPDATE ON user_xp_totals
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_streaks__set_updated_at
    BEFORE UPDATE ON user_streaks
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
