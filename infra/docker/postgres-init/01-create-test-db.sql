-- ─────────────────────────────────────────────────────────────────────────────
-- Runs once, on first initialisation of the postgres container only.
-- Does NOT run again while the volume exists (use `docker compose down -v` to reset).
--
-- Purpose: create the isolated database used by integration tests so that tests
-- never touch the development database.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE DATABASE lingua_test OWNER lingua;

-- Extensions are installed per-database.
-- pg_stat_statements: query performance visibility in development.
-- pgcrypto: gen_random_uuid() fallback for older paths (PG17 has it built in,
--           kept for explicitness of intent).
\connect lingua
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

\connect lingua_test
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
