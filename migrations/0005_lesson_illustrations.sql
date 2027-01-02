-- Illustration metadata for vocabulary entries, plus content expansion support.
-- Source of truth: docs/03-database/database-design.md §17 and
-- docs/adr/0010-illustrations-rtl-content.md.
--
-- `illustration_key` is a stable, locale-independent key resolved by the
-- learner web client to an inline SVG scene. Keeping the key in the database
-- lets review cards and lesson vocabulary blocks render the same visual
-- without shipping image binaries or external hotlinks.
--
-- Applied by sqlx::migrate! at startup. Never edit an applied migration.

ALTER TABLE vocabulary_entries
    ADD COLUMN illustration_key text;

ALTER TABLE vocabulary_entries
    ADD CONSTRAINT ck_vocabulary_entries__illustration_key
    CHECK (
        illustration_key IS NULL
        OR (
            length(illustration_key) BETWEEN 1 AND 64
            AND illustration_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        )
    );
