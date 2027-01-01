# AGENTS.md — Instruksi Permanen untuk AI Coding Agent

> **Baca file ini sepenuhnya sebelum menyentuh repository.**
> Dokumen ini bersifat normatif. Jika instruksi di sini bertentangan dengan
> kebiasaan/default agent, dokumen ini yang menang.
>
> Terakhir diperbarui: 2027-01-01 (frontend web learner pindah ke Next.js, ADR-0002).

---

## 1. Identitas Proyek

| Item | Nilai |
| --- | --- |
| Codename | **Lingua** (mudah diganti lewat konfigurasi; jangan hardcode di kode) |
| Kategori | Foreign Language Learning Platform / EdTech |
| Bahasa UI utama | Bahasa Indonesia (`id`) |
| Target | Web publik, Web learner, Admin dashboard, Android, iOS, REST API, CMS |
| Arsitektur | **Modular Monolith** (bukan microservices) |
| Prinsip | Rust-first, documentation-first, server-authoritative |

Bahasa kode (identifier, komentar kode, commit message) = **Inggris**.
Bahasa dokumentasi produk & UI copy = **Indonesia**.

---

## 2. Constraint Teknologi (tidak bisa dinegosiasikan)

**WAJIB:**

| Layer | Teknologi |
| --- | --- |
| Bahasa backend/domain | Rust (stable, tanpa nightly feature) |
| Frontend Web learner (`apps/web`) | Next.js **16.5.3** (App Router), React **19.3.1**, TypeScript, Tailwind CSS **4.3.3**, HeroUI v3 (`@heroui/react` + `@heroui/styles` **3.2.9**), `motion` **15.1.0**, `@number-flow/react` **0.6.2**, `canvas-confetti` **1.9.4**, `sonner` **2.0.8**, `lucide-react` (lihat ADR-0002, ADR-0008) |
| Frontend Admin/Mobile (rencana) | Dioxus **0.7.10** (pin `=0.7.10`); belum ada di repository |
| Backend | Axum **0.8.9** di atas Tokio **1.54** |
| Database | PostgreSQL 17 |
| Query & migration | SQLx **0.9.1** (`sqlx::migrate!`) |
| Cache/queue | Redis atau Valkey |
| Serialization | Serde |
| Password hashing | **Argon2id** (`argon2` crate, params dari env) |
| Logging | `tracing` + `tracing-subscriber` (structured) |
| Object storage | S3-compatible (MinIO di dev) |
| Container | Docker + Docker Compose |
| CI | GitHub Actions |

**DILARANG (pelanggaran = pekerjaan ditolak):**

- Laravel, PHP, Flutter sebagai mobile utama, Node.js sebagai backend utama. React/Next/Vue/Angular **hanya** diizinkan untuk `apps/web` sesuai ADR-0002; bukan untuk backend/domain.
- Dioxus 0.8 alpha/beta/nightly sebagai baseline produksi.
- Menebak nama API Dioxus/Next.js/React/HeroUI/Axum/SQLx. **Verifikasi ke dokumentasi versi yang dipin.**
- Microservices prematur.
- `unwrap()`/`expect()` pada jalur produksi tanpa invarian yang didokumentasikan.
- Hardcode secret, token, atau password di source, log, atau Docker image.
- UI palsu, tombol mati, endpoint kosong, dummy data di produksi.
- Menyembunyikan tombol sebagai pengganti authorization. **Permission selalu dicek di backend.**
- Business logic di komponen UI atau query DB langsung dari komponen frontend.
- Klaim "build berhasil" / "test lulus" tanpa benar-benar menjalankannya.

---

## 3. Realitas Environment (WAJIB DIBACA)

Host referensi adalah **Windows 11**, dan toolchain standard-nya **rusak**. Detail lengkap: `docs/00-discovery/01-repository-audit.md`.

| Fakta | Konsekuensi |
| --- | --- |
| Toolchain default = `stable-x86_64-pc-windows-gnu` | Jangan pakai target MSVC. `rustc` MSVC tidak ada. |
| Linker MinGW `ld` gagal pada path berspasi | `.cargo/config.toml` memaksa `linker = "rust-lld"`. **Jangan hapus baris itu.** |
| Visual Studio Build Tools tidak terpasang | Jangan menambah dependency yang butuh MSVC/`vswhere`. |
| `dx` (Dioxus CLI) diinstal via cargo | Hanya untuk rencana admin/mobile; jalankan dengan toolchain GNU, versi `=0.7.10`. Frontend web tidak memakai `dx`. |
| Node.js 20+ dan npm tersedia | Dipakai `apps/web` (Next.js); jalankan `npm run lint`, `npm run typecheck`, `npm run build` di `apps/web`. |
| Docker daemon bisa mati | DB dev saat ini lewat **Laragon PostgreSQL 17.12** di `127.0.0.1:5432`. Docker Desktop/WSL tetap opsi untuk infra; fallback WSL2 Ubuntu. |
| iOS **tidak bisa** dibangun di host ini | Jangan mengklaim iOS build lokal. Validasi di CI `macos-14`. |
| PostgreSQL native tersedia via Laragon | DB dev `lingua` dan DB test `lingua_test` memakai port 5432 (role `lingua`); bukan SQLite. |

Perintah shell memakai **PowerShell** (`pwsh`), bukan bash. Quote path yang mengandung spasi.

---

## 4. Struktur Repository

```text
lingua/
├── apps/
│   ├── api-server/     # Axum REST API + OpenAPI (satu binary; lihat ADR-0003)
│   ├── web/            # Next.js 16.5.3 App Router + React 19 + TypeScript + HeroUI v3 (ADR-0002, ADR-0008)
│   ├── admin/          # (rencana) Dioxus Web admin panel — belum ada
│   └── mobile/         # (rencana) Dioxus Mobile Android (+ iOS deferred) — belum ada
├── crates/
│   ├── domain/         # Entity, value object, invariant. TANPA framework/DB/Axum.
│   ├── application/    # Use case, orkestrasi, port (trait) — bergantung pada domain.
│   ├── infrastructure/ # Implementasi port: SQLx, S3, Redis, SMTP, speech.
│   ├── database/       # Pool, migrator, helper query bersama.
│   ├── api-contracts/  # DTO request/response + OpenAPI schema. Dipakai server & client.
│   ├── api-client/     # HTTP client untuk mobile/web
│   ├── authentication/ # Hashing, token, session
│   ├── authorization/  # RBAC, permission, ownership
│   ├── learning-engine/# Lesson, exercise, scoring
│   ├── spaced-repetition/ # SM-2 baseline
│   ├── media/          # Object storage abstraction
│   ├── notifications/  # Email + push adapter
│   ├── design-system/  # Token + komponen RSX bersama
│   ├── localization/   # String UI, locale, format tanggal/angka
│   └── test-support/   # Fixture & helper test (hanya dev)
├── migrations/         # SQLx migrations (versioned, append-only)
├── fixtures/           # Seed data eksplisit untuk dev/test
├── scripts/            # Setup, env, migrate, run
├── infra/              # docker/, nginx/, monitoring/, deployment/
├── docs/               # Sumber kebenaran (lihat docs/README.md)
├── .github/workflows/
├── docker-compose.yml
├── Cargo.toml / Cargo.lock
├── rust-toolchain.toml
├── .env.example
└── AGENTS.md
```

**Arah dependency (tidak boleh terbalik, tidak boleh cycle):**

```
apps/* ──► application ──► domain
   │            ▲
   └──► infrastructure ──┘ (mengimplementasikan trait/port milik application)

api-contracts dipakai bersama oleh apps Rust dan api-client.
apps/web (Next.js) memanggil HTTP /api/v1 dan mencerminkan DTO di src/lib/types.ts.
design-system & localization dipakai apps Rust (rencana admin/mobile).
domain TIDAK BOLEH bergantung pada: dioxus, axum, sqlx, tokio, serde-nya-DB.
```

Sebelum menambah crate baru, cek: (1) masih aktif, (2) kompatibel Rust 1.100 (dan Dioxus 0.7.10 untuk rencana admin/mobile), (3) lisensi (MIT/Apache-2.0 compatible), (4) `cargo audit` bersih, (5) benar-benar perlu. Untuk `apps/web`, cek kompatibilitas Next.js 16.5.3 + React 19.3.1 dan lisensi paket npm.

---

## 5. Konvensi Kode

1. **Idiomatic Rust.** Manfaatkan type system; tipe kuat > `String` bebas.
2. **Error:** `thiserror` di layer domain/application; `anyhow` hanya di boundary aplikasi (main, handler setup). Handler mengembalikan satu tipe `ApiError` yang dipetakan ke HTTP Problem Details.
3. **Tidak ada `unwrap()`/`expect()`** di jalur produksi. Pengecualian wajib diberi komentar `// SAFETY:` atau `// INVARIANT:`.
4. **Async:** jangan jalankan operasi blocking (fs, hashing berat, image, enkripsi) di runtime Tokio tanpa `spawn_blocking`. Hash Argon2 **wajib** `spawn_blocking`.
5. **Query:** hanya di layer repository/infrastructure. Gunakan `sqlx::query!`/`query_as!` bila memungkinkan (compile-time checked); hindari N+1; selalu paginasi untuk list.
6. **Transaksi:** wajib untuk operasi multi-tabel yang harus konsisten (XP, streak, submit lesson, enroll). Jangan tahan transaksi selama panggilan jaringan eksternal.
7. **Waktu:** simpan **UTC** (`TIMESTAMPTZ`). Konversi ke timezone user hanya di presentation.
8. **ID:** `UUID` v7/random untuk PK entitas utama.
9. **Naming:** `snake_case` untuk tabel/kolom, `PascalCase` untuk tipe, `snake_case` untuk fungsi; route REST plural (`/api/v1/courses`).
10. **Ukuran file:** modul > 500 baris atau fungsi > 60 baris = sinyal untuk dipecah.
11. **Komentar:** jelaskan **mengapa**, bukan **apa**. Jangan biarkan TODO menua.
12. **i18n:** UI Rust memakai crate `localization`; untuk `apps/web`, teks UI Indonesia berada di komponen/konstanta (ekstraksi i18n penuh menyusul) dan tidak boleh hardcode data produk palsu.
13. **Secret:** hanya dari env/config. Jangan pernah `println!`/`tracing`/console.log token, password, atau PII.
14. **Frontend web:** TypeScript strict, komponen di `apps/web/src/components`; primitif UI dari `@heroui/react` + `@heroui/styles`, panggilan API hanya lewat `src/lib/api.ts`. Ikuti `docs/05-frontend/web-architecture.md`.

---

## 6. Aturan Frontend (Next.js untuk `apps/web`)

- `apps/web` memakai **Next.js 16.5.3 App Router + React 19.3.1 + TypeScript strict + Tailwind CSS 4.3.3 + HeroUI v3 (`@heroui/react` 3.2.9, `@heroui/styles` 3.2.9)** dengan sistem visual *Playful Clay* (ADR-0008). Ikuti `docs/05-frontend/web-architecture.md`; jangan menambah state manager/UI kit berat tanpa kebutuhan nyata.
- Setiap halaman wajib punya: **loading, empty, error, success** state + responsive hingga lebar 320px.
- Komponen berada di `apps/web/src/components`; primitif UI dari `@heroui/react` (Button, Card, Chip, TextField, ProgressBar, Skeleton) dengan token/kelas kustom di `src/app/globals.css`; util `cn` dari `@/lib/utils`. Jangan menambah kembali shadcn/ui atau folder `src/components/ui`.
- Animasi memakai `motion/react` (dibungkus `MotionConfig reducedMotion="user"`), angka animasi `@number-flow/react`, toast `sonner`, dan confetti `canvas-confetti` hanya saat pelajaran lulus (dimuat dinamis bila `prefers-reduced-motion` bukan `reduce`). Ilustrasi dibuat sebagai SVG inline di `src/components` (tanpa aset/hotlink eksternal).
- Data dari backend hanya lewat `src/lib/api.ts` → endpoint `/api/v1` — **jangan** query DB, menyalin aturan penilaian/XP/streak ke klien, atau memakai data dummy.
- DTO dicerminkan di `src/lib/types.ts` dan harus disinkronkan dengan `crates/api-contracts/src/lib.rs`; ubah keduanya di commit yang sama.
- Browser-only API (mis. `localStorage`) hanya di sisi client; sesi saat ini memakai `localStorage` (lihat `src/lib/session-store.ts`), hardening cookie HttpOnly dicatat di ADR-0002.
- Aksesibilitas: semantic HTML, label form, focus ring terlihat, target sentuh ≥ 44px di mobile, kontras ≥ 4.5:1. Hormati `prefers-reduced-motion`.
- Jika admin/mobile Dioxus dibangun kemudian: RSX + Rust, komponen bersama di `crates/design-system`, dan verifikasi API ke dokumentasi versi terpin.

## 7. Aturan Mobile

- Android prioritas; iOS ditunda sampai ada runner macOS.
- Bottom navigation, mobile-first, bukan website desktop yang diperkecil.
- Offline: server authoritative; client mengirim **event** ber-`event_id` (idempotent), bukan state final yang bisa dimanipulasi.
- Audio: lewat abstraksi `MediaProvider`, jangan panggil API platform langsung dari UI.
- Token mobile disimpan di secure storage platform, **bukan** local storage biasa.

## 8. Aturan Database

- Semua perubahan schema lewat migration SQLx berurutan di `migrations/`. **Migration yang sudah pernah dijalankan tidak boleh diedit** — buat migration baru.
- Setiap tabel: PK, FK dengan `ON DELETE` eksplisit, `created_at`, `updated_at` bila relevan, index untuk kolom filter/join.
- Self-documenting constraint: `CHECK`, `UNIQUE`, `NOT NULL` di DB, bukan hanya di aplikasi.
- JSONB hanya untuk data yang benar-benar fleksibel (konfigurasi exercise), **wajib** punya versi schema + validasi.
- Soft delete (`deleted_at`) pakai partial index.

## 9. Aturan API

- Prefix `/api/v1`. JSON konsisten. Status HTTP benar (201 create, 204 delete, 409 conflict, 422 validasi).
- Error mengikuti HTTP Problem Details: `{type, title, status, detail, errors?}`.
- Pagination wajib untuk list: `?page=&page_size=&sort=&order=`, response menyertakan metadata.
- Validasi di boundary (deserializer + validator), bukan tersebar.
- Jangan pernah mengekspos stack trace, SQL, atau nama internal di response produksi.
- Endpoint admin wajib cek permission di backend, bukan hanya menyembunyikan UI.
- Setiap endpoint baru: tambahkan ke `docs/04-backend/api-reference.md` dan schema OpenAPI.

## 10. Testing

| Level | Kewajiban |
| --- | --- |
| Unit | Domain: scoring, XP, streak, jadwal review, permission. Wajib ada untuk setiap aturan bisnis. |
| Integration | Auth, authorization, CRUD admin, submit lesson, review, upload — pakai **PostgreSQL nyata**, bukan mock. |
| E2E | Alur kritis: register → login → pilih bahasa → enroll → selesaikan lesson → progress → XP → review. |
| Frontend | Render komponen, state loading/empty/error, validasi form. |

Perintah QA (jalankan sebelum menyatakan selesai):

```powershell
# Backend & crate Rust (gunakan RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-gnu di host ini)
cargo fmt --all -- --check
cargo check --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace

# Frontend web learner
cd apps/web
npm run lint
npm run typecheck
npm run build
```

`apps/web` bukan lagi anggota workspace Cargo; tidak ada `dx build` untuk web learner. Perintah build per-platform lain didokumentasikan di `docs/10-devops/ci-cd.md`.

---

## 11. Dokumentasi

- Dokumentasi adalah **sumber kebenaran**, bukan pelengkap. Kode yang berubah → dokumentasi terkait berubah di PR/commit yang sama.
- Perubahan arsitektur → **wajib** ADR baru di `docs/adr/NNNN-*.md` (jangan hapus ADR lama; tandai *Superseded by*).
- Setiap dokumen wajib memuat: tujuan, ruang lingkup, isi teknis, diagram (bila relevan), contoh, dependency, security consideration, acceptance criteria, referensi.
- Diagram memakai **Mermaid**.
- Jangan menulis dokumen yang isinya hanya template kosong.

---

## 12. Alur Kerja Agent (wajib diikuti)

1. **Inspect** — baca `AGENTS.md`, `docs/README.md`, file terkait, `git status`. Jangan berasumsi.
2. **Research** — verifikasi API ke dokumentasi versi yang dipin (Context7 / docs.rs / nextjs.org/docs). Jangan tebak signature.
3. **Plan** — tulis rencana singkat: tujuan, file yang disentuh, acceptance criteria, cara verifikasi.
4. **Implement** — vertical slice kecil (UI → API → validation → domain → DB → response). Jangan bangun seluruh frontend dulu.
5. **Test** — jalankan perintah QA di §10; perbaiki error sebelum lanjut.
6. **Document** — perbarui dokumen & ADR bila perlu.
7. **Report** — laporkan: yang dibuat, file baru/diubah, migration, endpoint, hasil test, kendala, pekerjaan berikutnya.

**Berhenti dan tanya** hanya jika: ada keputusan produk yang mengubah ruang lingkup, ada operasi destruktif pada data, atau dokumentasi resmi tidak mendukung kebutuhan (jangan paksakan implementasi yang tidak didukung).

---

## 13. Status Saat Ini

- Phase 0 (audit) — **selesai**, lihat `docs/00-discovery/01-repository-audit.md`.
- Phase 1 (dokumentasi) — sedang berjalan. Dokumen yang sudah ada: audit, PRD,
  product vision, persona, user journey, system/domain/deployment architecture,
  technology stack, folder structure, database design, ADR-0001, ADR-0002. Rincian
  per file ada di `docs/README.md` §3.
- Phase 2 (implementasi) — **dimulai sebagai vertical slice tipis**, bukan fitur utuh.

### Yang benar-benar ada di repository sekarang

| Area | Isi | Status |
| --- | --- | --- |
| `crates/domain` | `identity`, `value`, `ids`, `learning`, `progress`, `review`, `content`, `catalog`, `gamification` | Aturan bisnis + unit test |
| `crates/application` | use case auth, catalog, learning; port (`UserRepository`, `LearningRepository`, `Clock`, …), `AppError` | Kontrak + adapter |
| `crates/authentication` | Argon2id hash/verify via `spawn_blocking`, `needs_rehash` | Selesai + test |
| `crates/authorization` | Permission, role seed, `Principal::can` | Selesai + test |
| `crates/learning-engine` | Grading jawaban (choice/text/tokens/pairs/audio) | Selesai + test |
| `crates/spaced-repetition` | SM-2 baseline di balik trait `Scheduler` | Selesai + test |
| `crates/localization` | Parsing/normalisasi locale BCP-47, format tanggal | Selesai + test |
| `crates/api-contracts` | DTO auth, katalog, lesson, attempt, progress + `Page<T>` | Berisi endpoint yang berjalan |
| `crates/infrastructure` | Adapter PostgreSQL: pool + migrator, `PgUserRepository`, `PgSessionStore`, `PgLearningRepository`, `Argon2PasswordHasher`, token hashing | Teruji terhadap PostgreSQL nyata |
| `apps/api-server` | Router Axum + CORS, config, `ApiError`/Problem Details, health/ready, OpenAPI, auth, katalog, lesson attempt, progress | Berjalan; diuji `api_surface.rs`, `auth_db.rs`, `learning_db.rs` |
| `apps/web` | Next.js 16.5.3 (App Router, React 19.3.1, TypeScript, Tailwind 4, HeroUI v3, motion, NumberFlow, sonner, canvas-confetti): landing, register, login, katalog, detail kursus, lesson player, dashboard progres | `npm run lint`, `typecheck`, `build` lulus; lihat `docs/05-frontend/web-architecture.md` |

### Yang belum ada (jangan diklaim sudah jadi)

- Verifikasi email via SMTP belum tersambung ke endpoint; token verifikasi sudah
  disimpan di database tetapi belum ada pengirim email.
- Rate limiting login (counter Redis/Valkey) belum ada.
- Endpoint admin, review/SRS, vocabulary, dan mobile belum ada.
- Halaman web untuk review/SRS dan pengaturan profil belum ada.
- `apps/admin` dan `apps/mobile` belum ada.
- Belum ada satu pun commit Git; seluruh isi repository masih untracked.

Seed dev ada di `fixtures/seed_dev.sql` (akun demo `demo@lingua.local` /
`lingua-demo-pass-2026`); jangan pernah dipakai di produksi.

Perintah QA wajib lulus sebelum menyatakan selesai (di host ini `cargo` tidak ada di
PATH; jalankan lewat `$env:USERPROFILE\.cargo\bin\cargo.exe` dengan
`RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-gnu`):

```powershell
cargo fmt --all -- --check
cargo check --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

Untuk `apps/web`:

```powershell
cd apps/web
npm run lint
npm run typecheck
npm run build
```

DB dev lokal memakai Laragon PostgreSQL 17 (`127.0.0.1:5432`, database `lingua` dan
`lingua_test`); API berjalan di `127.0.0.1:8080`, web dev di `127.0.0.1:8081`
(`NEXT_PUBLIC_API_URL`).

Jangan menyatakan sebuah fitur selesai jika masih berupa UI dummy, endpoint kosong,
atau data statis.
