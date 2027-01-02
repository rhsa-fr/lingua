# Lingua

Platform belajar bahasa asing (EdTech) dengan UI Bahasa Indonesia. Backend **Rust
+ Axum** (modular monolith, server-authoritative) dan web learner **Next.js 16.5.3
+ React 19.3.1 + HeroUI v3**, database **PostgreSQL 17** lewat **SQLx 0.9.1**.

Repo ini berisi vertical slice yang benar-benar berjalan dan teruji: akun lengkap
(verifikasi email, lupa/reset password, ganti password, rate limit login), profil
dan preferensi learner, katalog bahasa/kursus, lesson player dengan penilaian
server (`multiple_choice`, `type_answer`, `order_tokens`, `match_pairs`), progress
(XP, level, streak, batas hari lokal), serta review SRS SM-2 dengan kartu
kosakata otomatis dari lesson yang lulus.

## Status jujur

| Ada dan teruji | Belum ada (jangan diklaim) |
| --- | --- |
| `crates/*` domain/application/infrastructure, `apps/api-server` Axum + OpenAPI | Admin/CMS, CRUD kosakata manual, mobile native (`apps/admin`, `apps/mobile`) |
| Migration `0001`–`0005` (append-only) + seed dev `fixtures/seed_dev.sql` | Worker/retry email; pengiriman email sinkron ke SMTP/outbox |
| `apps/web`: landing, auth + konfirmasi/reset, katalog, lesson, progres, `/review`, `/settings`, copy bahasa sehari-hari; test Vitest 4 file/32 test + E2E Playwright 7 test (lulus lokal 2027-01-02) | E2E Playwright di CI (masih lokal); QA manual alur email outbox + verifikasi/reset end-to-end |
| CI `.github/workflows/ci.yml` (Rust + PostgreSQL 17; web lint/typecheck/test/build) | Run CI di GitHub menunggu push; provisi produksi |

Rincian arsitektur, ADR, dan kontrak API ada di [`docs/`](./docs/README.md) dan
[`AGENTS.md`](./AGENTS.md).

## Teknologi

| Layer | Teknologi |
| --- | --- |
| Backend & domain | Rust stable (edition 2024, `rust-version = "1.100"`), Axum 0.8.9, Tokio 1.54, SQLx 0.9.1 |
| Database | PostgreSQL 17 (waktu UTC; batas hari learner memakai IANA timezone dari preferensi) |
| Auth | Argon2id (`spawn_blocking`), token opaque ber-hash SHA-256, rotasi refresh token |
| Email | `lettre` 0.11 (SMTP/Tokio) untuk staging/production; outbox file di development |
| Timezone | `chrono-tz` 0.10 |
| Web learner | Next.js 16.5.3 (App Router), React 19.3.1, TypeScript strict, Tailwind CSS 4.3.3, HeroUI v3 3.2.9, `motion` 15.1.0, `@number-flow/react`, `sonner`, `canvas-confetti`, `lucide-react` |
| Docs API | OpenAPI 3.1 (`utoipa`) + Swagger UI di `/docs` |

## Struktur Repository

```text
lingua/
├── apps/
│   ├── api-server/     # Binary Axum: REST /api/v1 + OpenAPI + probe
│   └── web/            # Next.js web learner
├── crates/
│   ├── domain/         # Entity, value object, invariant — tanpa framework/DB
│   ├── application/    # Use case, port, validasi, time::local_day
│   ├── infrastructure/ # Adapter PostgreSQL, email, rate limiter, session
│   ├── api-contracts/  # DTO request/response + OpenAPI schema (dicerminkan di apps/web/src/lib/types.ts)
│   ├── authentication/ # Argon2id
│   ├── authorization/  # RBAC & permission
│   ├── learning-engine/# Grading choice/text/order_tokens/match_pairs/audio
│   ├── spaced-repetition/ # Scheduler SM-2
│   └── localization/   # Locale BCP-47 & format tanggal
├── migrations/         # SQLx migrations append-only (0001–0004)
├── fixtures/           # Seed dev/test (bukan untuk produksi)
├── docs/               # Sumber kebenaran: PRD, arsitektur, API, DB, ADR
├── .github/workflows/  # CI
├── .env.example        # Kontrak env (lihat docs/10-devops/development-setup.md)
└── docker-compose.yml  # PostgreSQL, Valkey, MinIO, Mailpit (opsional)
```

Arah dependency: `apps/*` → `application` → `domain`; `infrastructure`
mengimplementasikan port milik `application`. Domain tidak boleh bergantung pada
Axum/SQLx/Dioxus.

## Quick Start (Development)

Panduan lengkap termasuk troubleshooting Windows + Laragon ada di
[`docs/10-devops/development-setup.md`](./docs/10-devops/development-setup.md).

### 1. Database

Gunakan PostgreSQL 17 lokal (Laragon di `127.0.0.1:5432`, database `lingua` dan
`lingua_test`, role `lingua`) atau:

```powershell
docker compose up -d postgres
```

Migration dijalankan otomatis oleh API/test lewat `sqlx::migrate!`. Jangan
mengedit migration yang sudah pernah dijalankan; buat migration baru.

### 2. Backend

```powershell
Copy-Item .env.example .env
# Host referensi Windows memakai toolchain GNU:
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
& "$env:USERPROFILE\.cargo\bin\cargo.exe" run -p lingua-app
```

API mendengarkan di `127.0.0.1:8080` (`APP_BIND_ADDR`). Probe:
`GET /health/live`, `GET /health/ready`, `GET /api/v1/ping`. Swagger UI:
`http://127.0.0.1:8080/docs`.

Di development tanpa `SMTP_HOST`, email verifikasi/reset ditulis sebagai `.eml`
ke `EMAIL_OUTBOX_DIR` (default `var/email-outbox`, di-ignore Git). Di
`staging`/`production`, `SMTP_HOST` wajib atau proses menolak start. Tautan email
memakai `WEB_APP_URL` (default `http://localhost:8081`).

### 3. Web learner

```powershell
cd apps/web
Copy-Item .env.example .env.local   # opsional; default NEXT_PUBLIC_API_URL=http://127.0.0.1:8080
npm install
npm run dev
```

Buka `http://127.0.0.1:8081`.

### Akun demo

Seed dev memuat akun `demo@lingua.local` dengan password yang terdokumentasi di
`AGENTS.md` §13. **Hanya untuk development/test** — jangan pernah dipakai di
produksi. Seed tidak dijalankan otomatis di produksi.

## API Singkat

Kontrak lengkap: [`docs/04-backend/api-reference.md`](./docs/04-backend/api-reference.md)
dan OpenAPI di `/docs/openapi.json`.

| Grup | Endpoint |
| --- | --- |
| Auth | `POST /api/v1/auth/{register,verify-email,resend-verification,forgot-password,reset-password,login,refresh,logout}`, `GET /api/v1/auth/me` |
| Profil | `GET/PUT /api/v1/me/profile`, `POST /api/v1/me/password` |
| Katalog & lesson | `GET /api/v1/languages`, `/courses`, `/courses/{id}`, `/lessons/{id}`, `POST /api/v1/courses/{id}/enroll`, `POST /api/v1/lessons/{id}/attempts` |
| Progress | `GET /api/v1/me/enrollments`, `/me/progress` |
| Review SRS | `GET /api/v1/review/{summary,due,suspended}`, `POST /api/v1/review/{card_id}/{grade,suspend,resume}` |
| Sistem | `GET /health/live`, `/health/ready`, `/system/version`, `/api/v1/ping` |

Error mengikuti Problem Details `{code,title,status,detail,errors?,request_id?}`
(detail internal/stack trace tidak pernah dikirim). Respons `429` menyertakan
`Retry-After`.

## QA Wajib

Jalankan sebelum menyatakan pekerjaan selesai:

```powershell
# Rust (host referensi; di Linux/CI gunakan toolchain Linux stabil)
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
$env:TEST_DATABASE_URL = "postgres://lingua:<password>@127.0.0.1:5432/lingua_test"

& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --all -- --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" check --workspace
& "$env:USERPROFILE\.cargo\bin\cargo.exe" clippy --workspace --all-targets -- -D warnings
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --workspace
```

```powershell
cd apps/web
npm run lint
npm run typecheck
npm test
npm run build
```

E2E browser Playwright (`npm run test:e2e`) dijalankan lokal terhadap API
`:8080`, web `:8081`, dan seed dev (lihat
[`docs/10-devops/development-setup.md`](./docs/10-devops/development-setup.md)).

Test integrasi (`apps/api-server/tests/*_db.rs`) memakai PostgreSQL nyata
(`TEST_DATABASE_URL`) dan melakukan `TRUNCATE` + seed — jangan arahkan ke database
dev/produksi. Tanpa `TEST_DATABASE_URL`, test integrasi tidak berjalan (skip);
bila diset tetapi koneksi/migrasi/seed gagal, test panic dan gagal. Jangan
menganggap test yang di-skip sebagai lulus.

## Keamanan & Kontribusi

- Jangan pernah menulis secret, token, password, atau kredensial ke source, log,
  `.env.example`, maupun dokumentasi. `.env` di-ignore Git.
- Permission selalu dicek di backend; menyembunyikan tombol bukan otorisasi.
- Nilai XP, streak, kuota review, jadwal SM-2, dan status kelulusan lesson
  dihitung server; kunci jawaban tidak dikirim sebelum attempt dinilai.
- UI copy Bahasa Indonesia; identifier/komentar kode/commit message Inggris.
- Migration append-only; perubahan arsitektur wajib ADR baru di `docs/adr/`.
- Perubahan kode wajib memperbarui dokumen terkait di commit yang sama.
- Lihat [`AGENTS.md`](./AGENTS.md) untuk aturan lengkap dan alur kerja agent.

## Lisensi

Apache License 2.0 — lihat [`LICENSE`](./LICENSE).
