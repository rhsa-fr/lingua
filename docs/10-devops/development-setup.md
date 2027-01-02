# Development Setup — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/10-devops/development-setup.md` |
| Versi | 1.0 |
| Tanggal | 2027-01-02 (Asia/Jakarta) |
| Status | Selesai + terverifikasi di host referensi Windows 11 + Laragon PostgreSQL 17 |
| Ruang lingkup | Menyiapkan backend Rust/Axum, PostgreSQL 17, dan `apps/web` Next.js untuk development lokal serta menjalankan QA |

## 1. Tujuan

Memberi satu jalur setup yang dapat diulang di host referensi (Windows 11,
PowerShell, Laragon PostgreSQL) tanpa mengandalkan asumsi environment:

- toolchain Rust GNU + `rust-lld` yang benar untuk mesin ini,
- database pengembangan `lingua` dan database test `lingua_test` yang terpisah,
- konfigurasi minimum yang benar-benar dibaca `apps/api-server/src/config.rs`,
- cara menguji email verifikasi/reset tanpa server SMTP eksternal,
- perintah QA yang wajib lulus sebelum menyatakan pekerjaan selesai.

## 2. Prasyarat

| Komponen | Versi / lokasi | Catatan |
| --- | --- | --- |
| Rust | stable (workspace `rust-version = "1.100"`), triple `stable-x86_64-pc-windows-gnu` | Dipin di `rust-toolchain.toml`; jangan pakai target MSVC di host referensi |
| Linker | `rust-lld` via `.cargo/config.toml` | **Jangan hapus** baris linker; `ld` MinGW gagal pada path berspasi |
| PostgreSQL | 17 di `127.0.0.1:5432` (Laragon) atau `docker compose up -d postgres` | Database `lingua` (dev) dan `lingua_test` (test) milik role `lingua` |
| Node.js | 20+ (CI memakai Node 22) + npm | Hanya untuk `apps/web`; bukan runtime backend |
| Docker (opsional) | Docker Desktop / WSL2 | Untuk `docker-compose.yml` (Postgres, Valkey, MinIO, Mailpit) bila tidak memakai Laragon |

Di host referensi, `cargo` tidak ada di PATH default dan build/test membutuhkan
`D:\mingw64\bin` (untuk `dlltool` crate `raw-dylib`). Contoh pemanggilan aman:

```powershell
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
& "$env:USERPROFILE\.cargo\bin\cargo.exe" --version
```

## 3. Langkah Cepat

### 3.1 Database

Dengan Laragon: pastikan PostgreSQL 17 berjalan di `127.0.0.1:5432`, lalu buat
database/role sesuai `.env.example` (database `lingua` dan `lingua_test`, role
`lingua`). Dengan Docker:

```powershell
docker compose up -d postgres
```

Migration tidak dijalankan manual: `sqlx::migrate!` dijalankan otomatis oleh
API saat startup dan oleh setiap test integrasi yang memakai `TEST_DATABASE_URL`.
Migration bersifat append-only; **jangan mengedit file di `migrations/` yang sudah
pernah dijalankan** — buat migration baru.

### 3.2 Environment backend

```powershell
Copy-Item .env.example .env
```

Sesuaikan minimal nilai berikut (lihat §4 untuk daftar lengkap):

- `DATABASE_URL` → database dev `lingua`.
- `TEST_DATABASE_URL` → database test `lingua_test` (hanya untuk test, jangan
  pernah menunjuk ke database dev/produksi).
- `WEB_APP_URL` → origin `apps/web` (default `http://localhost:8081`) agar tautan
  verifikasi/reset di email mengarah ke halaman web yang benar.
- `CORS_ALLOWED_ORIGINS` → harus memuat origin web (default sudah mencakup
  `http://localhost:8081` dan `http://127.0.0.1:8081`).
- `SMTP_HOST` → biarkan kosong di development agar email ditulis ke outbox file;
  di `staging`/`production` nilai ini **wajib** atau proses menolak start.
- `EMAIL_OUTBOX_DIR` → folder outbox dev (default `var/email-outbox`, sudah
  di-ignore Git lewat `/var/`).

`AUTH_*`, `LEARNING_*`, dan `RATE_LIMIT_AUTH_PER_MINUTE` sudah punya default yang
cocok untuk development; nilainya dapat diubah tanpa mengubah kode.

### 3.3 Menjalankan API

```powershell
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
& "$env:USERPROFILE\.cargo\bin\cargo.exe" run -p lingua-app
```

API mendengarkan di `127.0.0.1:8080` (mengikuti `APP_BIND_ADDR` atau `IP`/`PORT`).
Cek kesehatan:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/health/ready
Invoke-RestMethod http://127.0.0.1:8080/api/v1/ping
```

Swagger UI: `http://127.0.0.1:8080/docs`.

#### Email development tanpa SMTP

Saat `SMTP_HOST` kosong di development, `OutboxEmailSender` menulis setiap email
(verifikasi dan reset password) sebagai file `.eml` di `EMAIL_OUTBOX_DIR`.
Buka file terbaru untuk mengambil tautan `http://localhost:8081/verify-email?token=...`
atau `.../reset-password?token=...`. Bila ingin menguji SMTP sungguhan, jalankan
`docker compose up -d mailpit` lalu set `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`,
`SMTP_TLS_MODE=none` (UI Mailpit di `http://localhost:8025`).

Akun demo seed (`fixtures/seed_dev.sql`, hanya untuk dev/test, jangan dipakai di
produksi) adalah `demo@lingua.local` dengan password yang terdokumentasi di
`AGENTS.md` §13 dan `docs/03-database/database-design.md` §17. Seed dimuat oleh
test integrasi; untuk database dev, muat fixture secara eksplisit bila database
masih kosong (jangan pernah menjalankannya di produksi).

### 3.4 Menjalankan web learner

```powershell
cd apps/web
Copy-Item .env.example .env.local   # opsional bila URL API bukan default
npm install
npm run dev
```

Buka `http://127.0.0.1:8081`. `NEXT_PUBLIC_API_URL` default
`http://127.0.0.1:8080`.

## 4. Variabel Environment

### 4.1 Variabel yang dibaca loader saat ini

Sumber: `apps/api-server/src/config.rs`.

| Kelompok | Variabel | Default / catatan |
| --- | --- | --- |
| Aplikasi | `APP_ENV`, `APP_BIND_ADDR` (fallback `IP`/`PORT`) | `development`, `127.0.0.1:8080` |
| Web link | `WEB_APP_URL` | `http://localhost:8081`; dipakai tautan email |
| Database | `DATABASE_URL`, `DATABASE_MAX_CONNECTIONS` | wajib di staging/production; maks koneksi 10 |
| CORS | `CORS_ALLOWED_ORIGINS` | origin dipisah koma |
| Auth | `AUTH_ACCESS_TOKEN_TTL_SECONDS`, `AUTH_REFRESH_TOKEN_TTL_SECONDS`, `AUTH_ARGON2_MEMORY_KIB`, `AUTH_ARGON2_ITERATIONS`, `AUTH_ARGON2_PARALLELISM`, `AUTH_MAX_LOGIN_ATTEMPTS`, `AUTH_LOGIN_LOCKOUT_SECONDS`, `AUTH_EMAIL_VERIFICATION_TTL_SECONDS`, `AUTH_PASSWORD_RESET_TTL_SECONDS` | lihat `.env.example` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_ADDRESS`, `SMTP_TLS_MODE`, `EMAIL_OUTBOX_DIR` | `SMTP_HOST` wajib di staging/production; modes `none|starttls|implicit` |
| Rate limit | `RATE_LIMIT_AUTH_PER_MINUTE` | fixed window 60 detik per identifier ter-hash; `0` menonaktifkan |
| Learning | `LEARNING_XP_PER_CORRECT`, `LEARNING_XP_LESSON_COMPLETION`, `LEARNING_XP_PERFECT_BONUS`, `LEARNING_XP_FIRST_COMPLETION`, `LEARNING_DAILY_GOAL_XP`, `LEARNING_LEVEL_XP_STEP` | lihat `.env.example` |
| Lain | `LOG_LEVEL` (dibaca config) dan `RUST_LOG` (dipakai inisialisasi tracing) | `info` |

### 4.2 Placeholder fase berikutnya

`.env.example` juga memuat nama variabel untuk Redis/Valkey, S3/MinIO, speech
provider, observability, feature flags, secret JWT/cookie, `DATABASE_MIN_CONNECTIONS`,
`DATABASE_ACQUIRE_TIMEOUT_SECS`, `RATE_LIMIT_PER_MINUTE`, dan `APP_NAME`/`APP_URL`/
`APP_DEFAULT_*`. Variabel tersebut **belum dibaca loader** pada slice ini; jangan
menganggapnya mengaktifkan fitur. Token yang dipakai sekarang adalah token opaque
ber-hash SHA-256, bukan JWT; sesi web disimpan di `localStorage`.

## 5. QA Wajib

Backend & crate Rust (gunakan PowerShell, cek `$LASTEXITCODE`):

```powershell
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
$env:TEST_DATABASE_URL = "postgres://lingua:<password-dari-.env>@127.0.0.1:5432/lingua_test"

& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --all -- --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" check --workspace
& "$env:USERPROFILE\.cargo\bin\cargo.exe" clippy --workspace --all-targets -- -D warnings
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --workspace
```

Test integrasi di `apps/api-server/tests/*_db.rs` adalah no-op bila
`TEST_DATABASE_URL` tidak diset; jalankan dengan database `lingua_test` agar
verifikasi nyata. Bila `TEST_DATABASE_URL` diset tetapi koneksi, migrasi, atau
seed gagal, helper langsung panic (test gagal) — tidak lagi diam-diam lulus.
Test memakai database itu secara bergantian (mutex + TRUNCATE + seed) — jangan
menunjuk ke database dev.

Frontend web:

```powershell
cd apps/web
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` menjalankan Vitest + jsdom + React Testing Library (unit/komponen,
tanpa browser/API). Untuk E2E Playwright, siapkan stack lokal: API di
`127.0.0.1:8080` dengan database `lingua` yang sudah di-seed
`fixtures/seed_dev.sql`, lalu build/jalankan web di `127.0.0.1:8081`
(`npm run build` lalu `npm run start`). Kemudian:

```powershell
cd apps/web
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE = "$env:USERPROFILE\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe" # opsional bila memakai Chromium yang sudah ada
npm run test:e2e
```

Bila browser bawaan Playwright belum terpasang, jalankan sekali
`npx playwright install chromium` (tanpa env `PLAYWRIGHT_CHROMIUM_EXECUTABLE`).
E2E memakai akun demo seed dan menulis attempt/lesson/review ke database dev;
jangan arahkan ke database produksi.

## 6. Troubleshooting

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| Link gagal `ld`/path berspasi | `D:\mingw64\bin` belum di PATH atau `.cargo/config.toml` diubah | Tambahkan PATH sesuai §2; jangan hapus `linker = "rust-lld"` |
| `cargo` tidak dikenali | Cargo tidak di PATH | Panggil `$env:USERPROFILE\.cargo\bin\cargo.exe` |
| API `503` pada `/health/ready` | `DATABASE_URL` kosong/salah atau PostgreSQL mati | Periksa Laragon/Docker dan `.env` |
| Register `503 service_unavailable` | Komposisi email tidak terkonfigurasi | Di dev pastikan outbox aktif (tanpa `SMTP_HOST` pun `OutboxEmailSender` terpasang); di staging/production isi `SMTP_HOST` |
| Email tidak masuk | Dev memakai outbox file (bukan SMTP) atau SMTP gagal | Periksa `var/email-outbox`; cek log SMTP (tanpa PII) atau Mailpit |
| `npm run build` gagal font | Tidak ada koneksi internet untuk `next/font/google` saat build | Build butuh akses Google Fonts atau cache font; jalankan di mesin/CI yang punya koneksi |
| Test integrasi lulus instan 0 assertion | `TEST_DATABASE_URL` tidak diset (helper skip) | Set env ke `lingua_test` seperti §5; bila diset tetapi DB bermasalah, test kini panic dan gagal |
| E2E gagal `Executable doesn't exist` | Revisi Chromium Playwright belum terunduh | `npx playwright install chromium` atau set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` ke `chrome.exe` yang ada |
| E2E gagal login demo / data kosong | API tidak berjalan atau DB dev belum di-seed | Jalankan API `:8080` dengan `DATABASE_URL` ke DB dev yang sudah memuat `fixtures/seed_dev.sql` |

## 7. Security Consideration

- `.env` tidak boleh di-commit; `.gitignore` mengabaikan `.env`, `.env.*` (kecuali
  `.env.example`), `*.pem`, `*.key`, dan `secrets/`.
- `TEST_DATABASE_URL` wajib database test terpisah; test melakukan `TRUNCATE`.
- Secret SMTP/password hanya dari env; tidak ada kredensial produksi di repo.
- Outbox dev berisi token verifikasi/reset plaintext di file `.eml` — hanya untuk
  mesin lokal, folder `var/` di-ignore Git, dan jangan pernah dipakai di produksi.
- Jangan mencatat token, password, isi email, atau header otentikasi ke log/vault.

## 8. Acceptance Criteria

- [x] Dokumentasi merujuk variabel yang benar-benar dibaca loader dan memisahkan
  placeholder yang belum aktif.
- [x] Ada jalur email dev tanpa Docker/SMTP (outbox file).
- [x] Ada perintah QA lengkap untuk Rust + PostgreSQL nyata dan untuk web (lint, typecheck, `npm test`, build, serta E2E lokal).
- [x] Constraint toolchain host referensi (`windows-gnu`, `rust-lld`, PATH
  `D:\mingw64\bin`) terdokumentasi.
- [x] Migration dijalankan otomatis; tidak ada instruksi mengedit migration lama.

## 9. Referensi

- `AGENTS.md` §3, §10, §13
- `.env.example`, `apps/web/.env.example`
- `docs/04-backend/api-reference.md`
- `docs/05-frontend/web-architecture.md`
- `docs/03-database/database-design.md` §17
- `docs/10-devops/ci-cd.md`
- [ADR-0009](../adr/0009-account-review-exercises.md)
