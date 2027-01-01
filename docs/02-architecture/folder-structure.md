# Struktur Folder & Cargo Workspace — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/folder-structure.md` |
| Versi | 1.1 (revisi frontend web, 2027-01-01) |
| Tanggal | 2026-12-07 (Asia/Jakarta); direvisi 2027-01-01 |
| Status | **Sebagian terimplementasi** — workspace Rust + `apps/web` Next.js sudah ada |
| Keputusan terkait | ADR-0001, ADR-0002, ADR-0003 |

> **Pernyataan status.** Struktur di bawah adalah target arsitektur; per 2027-01-01
> workspace Rust (`apps/api-server`, `crates/*`, `migrations/`, `fixtures/`) dan
> frontend web Next.js (`apps/web`) sudah ada. `apps/web` **bukan** anggota workspace
> Cargo: ia aplikasi Node.js/Next.js 16.5.3 dengan `package.json` sendiri dan memanggil
> `/api/v1` lewat HTTP (ADR-0002). `apps/admin` dan `apps/mobile` belum ada.

---

## 1. Tujuan

1. Menetapkan **peta crate** workspace secara lengkap sehingga penambahan kode
   berikutnya tidak dilakukan secara ad-hoc.
2. Mendokumentasikan **tanggung jawab tunggal** setiap crate, termasuk apa yang
   **tidak** boleh ada di dalamnya.
3. Memberi kriteria eksplisit **kapan membuat crate baru** dan kapan cukup menambah
   modul — mencegah baik monolit-raksasa maupun ledakan crate.
4. Menjaga arah dependency dapat diverifikasi secara mekanis di CI.

**Ruang lingkup:** struktur direktori, pembagian crate, aturan dependency, konvensi
penamaan modul, dan isi contoh sebuah modul.
**Di luar ruang lingkup:** detail skema database (`docs/03-database/*`), konvensi API
(`docs/04-backend/*`), struktur komponen UI (`docs/05-frontend/*`).

---

## 2. Struktur Repository (target)

```text
lingua/
├── apps/
│   ├── api-server/          # Satu binary: Axum REST /api/v1 + OpenAPI
│   ├── web/                 # Next.js 16.5.3 App Router + React 19 + TypeScript + HeroUI v3 (ADR-0002, ADR-0008)
│   ├── admin/               # (rencana) Dioxus Web admin panel di /admin — belum ada
│   └── mobile/              # (rencana) Dioxus Mobile Android (iOS deferred) — belum ada
├── crates/
│   ├── domain/              # Entity, value object, invariant (tanpa framework)
│   ├── application/         # Use case, orkestrasi, port (trait)
│   ├── infrastructure/      # Implementasi port: SQLx, S3, Valkey, SMTP, speech
│   ├── database/            # Pool, migrator, helper query bersama
│   ├── api-contracts/       # DTO request/response + skema OpenAPI
│   ├── api-client/          # HTTP client untuk web/admin/mobile
│   ├── authentication/      # Argon2id, token, session
│   ├── authorization/       # RBAC, permission, ownership
│   ├── learning-engine/     # Lesson, exercise, scoring
│   ├── spaced-repetition/   # SM-2 baseline
│   ├── media/               # Abstraksi object storage + MediaProvider
│   ├── notifications/       # Adapter email + push
│   ├── design-system/       # Token + komponen RSX bersama
│   ├── localization/        # String UI, locale, format tanggal/angka
│   └── test-support/        # Fixture & helper test (dev only)
├── migrations/              # SQLx migrations (versioned, append-only)
├── fixtures/                # Seed data eksplisit untuk dev/test
├── scripts/                 # Setup, env, migrate, run, android-env
├── infra/
│   └── docker/
│       └── postgres-init/   # Inisialisasi DB test (sudah ada)
├── docs/                    # Sumber kebenaran
├── .github/workflows/       # CI
├── docker-compose.yml       # Infra dev (sudah ada)
├── Cargo.toml               # Workspace root
├── Cargo.lock               # WAJIB di-commit
├── rust-toolchain.toml      # Sudah ada
├── .env.example             # Sudah ada
├── .cargo/config.toml       # Sudah ada (rust-lld untuk windows-gnu)
└── AGENTS.md
```

Struktur ini identik dengan `AGENTS.md` §4. Perbedaan hanya pada penambahan
`infra/docker/postgres-init/` yang **sudah ada** di disk dan belum tercantum di
`AGENTS.md`.

---

## 3. Root Workspace

`Cargo.toml` di root adalah *virtual manifest* (`[workspace]` tanpa `[package]`).
Tujuannya agar versi dependency tidak mengalami drift antar crate.

```toml
# Cargo.toml — RENCANA, belum ada di disk.
[workspace]
resolver = "2"
members = [
    "apps/api-server",
    # apps/web adalah aplikasi Next.js (package.json), BUKAN crate Cargo (ADR-0002)
    # apps/admin dan apps/mobile belum ada
    "crates/domain",
    "crates/application",
    "crates/infrastructure",
    # ... seluruh crate pada §2
]

[workspace.package]
edition = "2021"
rust-version = "1.100"
license = "MIT OR Apache-2.0"

[workspace.dependencies]
# Versi terpin — SATU sumber kebenaran untuk seluruh workspace.
dioxus   = "=0.7.10"
axum     = "0.8.9"
sqlx     = "0.9.1"
tokio    = "1.54"
serde    = { version = "1", features = ["derive"] }
tracing  = "0.1"
tracing-subscriber = "0.3"
uuid     = { version = "1", features = ["v7", "serde"] }
thiserror = "2"
chrono   = { version = "0.4", features = ["serde"] }
```

**Aturan versi.** Crate anggota **wajib** memakai `{ workspace = true }`, bukan
menuliskan versi sendiri. Ini mencegah dua crate memakai versi `axum` berbeda —
kondisi yang menghasilkan error tipe yang membingungkan.

> **Catatan MSRV.** `rust-version` pada workspace harus **≥ 1.94.0** karena
> `sqlx 0.9.1` menetapkan MSRV 1.94.0 (tertinggi di antara dependency terpin).
> Toolchain referensi adalah 1.100, sehingga tidak ada konflik. Rincian di
> `technology-stack.md` §5.

---

## 4. Tanggung Jawab per Crate

### 4.1 `apps/`

| Aplikasi | Tipe | Tanggung jawab | **Tidak boleh** berisi |
| --- | --- | --- | --- |
| `api-server` | Bin Rust (server) | Satu-satunya binary backend. Entrypoint Axum/Tokio, perakitan router `/api/v1`, middleware, wiring dependency, pemuatan konfigurasi, startup worker. | Aturan bisnis, query SQL langsung. |
| `web` | Aplikasi Node.js (Next.js 16.5.3) | Landing page dan UI learner. React 19 + TypeScript + Tailwind 4 + HeroUI v3 + motion (ADR-0008). | Query DB, penyalinan aturan bisnis, panggilan langsung ke infrastruktur; akses API hanya lewat `src/lib/api.ts`. |
| `admin` (rencana) | Dioxus Web | Panel admin di `/admin`. CRUD konten, moderasi. | Bypass permission (harus lewat API). |
| `mobile` (rencana) | Dioxus Mobile | Aplikasi Android. Bottom navigation, offline queue. | Feature `server`, Server Function, akses DB langsung. |

### 4.2 `crates/` — inti

| Crate | Tanggung jawab | Aturan keras |
| --- | --- | --- |
| `domain` | Entity, value object, aggregate, invariant, error domain. | **Hanya** `std` + crate murni (`uuid`, `time`/`chrono`, `thiserror`). **Dilarang**: `dioxus`, `axum`, `sqlx`, `tokio`, `reqwest`. |
| `application` | Use case, transaksi, deklarasi **port** (trait). | **Dilarang** menyebut tipe konkret infrastruktur (`PgPool`, `S3Client`). Hanya `domain` + trait. |
| `infrastructure` | Implementasi port: repository SQLx, adapter S3, cache Valkey, SMTP, speech. | **Dilarang** memuat aturan bisnis; hanya pemetaan data. |
| `database` | `PgPool` factory, `sqlx::migrate!`, helper transaksi. | **Dilarang** memuat use case. |

### 4.3 `crates/` — fitur domain

| Crate | Tanggung jawab | Catatan |
| --- | --- | --- |
| `authentication` | Hash Argon2id (`spawn_blocking`), encode/decode token, session. | Params dari env. Tidak menyimpan secret di kode. |
| `authorization` | RBAC, evaluasi permission, ownership check. | Fungsi murni `(subject, action, resource) -> bool`. |
| `learning-engine` | Model lesson/exercise, aturan scoring. | Fungsi murni; waktu sebagai parameter. |
| `spaced-repetition` | SM-2 baseline. | Murni; dapat diuji tanpa DB. |
| `media` | Abstraksi object storage, presigned URL, validasi tipe/ukuran, `MediaProvider`. | Batas ukuran dari `S3_MAX_UPLOAD_BYTES`. |
| `notifications` | Adapter email (SMTP) + push. | Bila SMTP tidak dikonfigurasi, laporkan "not configured" — jangan pura-pura sukses. |

### 4.4 `crates/` — lintas potong

| Crate | Tanggung jawab | Aturan |
| --- | --- | --- |
| `api-contracts` | DTO request/response, skema OpenAPI, tipe error bersama. | Dipakai **server dan klien Rust**. Tidak boleh memuat logika. Perubahan = perubahan kontrak; cermin TypeScript di `apps/web/src/lib/types.ts` wajib disinkronkan. |
| `api-client` | HTTP client Rust bertipe untuk admin/mobile (rencana). | Untuk `apps/web`, klien ada di `apps/web/src/lib/api.ts` dan hanya ia yang memanggil `/api/v1`. |
| `design-system` | Token + komponen RSX bersama untuk admin/mobile (rencana). | Tidak boleh memuat data fetching. Web learner memakai komponen `apps/web/src/components/ui`. |
| `localization` | String UI, locale, format tanggal/angka untuk crate Rust. | Teks UI web learner berada di `apps/web` (ekstraksi i18n menyusul). |
| `test-support` | Fixture, builder, helper integrasi. | **Dev-only**; tidak boleh masuk dependency produksi. |

---

## 5. Aturan Dependency (normatif)

```mermaid
flowchart TD
    subgraph APPS["apps/*"]
        APISRV["api-server"]
        WEB["web"]
        ADMIN["admin"]
        MOBILE["mobile"]
    end

    subgraph SHARED["crate bersama"]
        CONTRACTS["api-contracts"]
        APICLIENT["api-client"]
        DS["design-system"]
        LOC["localization"]
    end

    subgraph APP["application"]
        APPL["application<br/>(use case + port)"]
    end

    subgraph DOM["domain"]
        DOMN["domain<br/>learning-engine<br/>spaced-repetition<br/>authorization"]
    end

    subgraph INFRA["infrastructure"]
        INFR["infrastructure<br/>database<br/>media<br/>notifications<br/>authentication"]
    end

    WEB --> APICLIENT
    ADMIN --> APICLIENT
    MOBILE --> APICLIENT
    WEB --> DS
    ADMIN --> DS
    MOBILE --> DS
    WEB --> LOC
    ADMIN --> LOC
    MOBILE --> LOC
    APICLIENT --> CONTRACTS

    APISRV --> APPL
    APISRV --> CONTRACTS
    APISRV --> INFR
    APPL --> DOMN
    INFR -.->|implementasi port| APPL
    INFR --> DOMN
```

### 5.1 Larangan yang ditegakkan

| # | Larangan | Alasan |
| --- | --- | --- |
| L-1 | `domain` bergantung pada `dioxus`, `axum`, `sqlx`, `tokio`, `reqwest` | Domain harus dapat diuji tanpa runtime/DB. |
| L-2 | `application` menyebut tipe konkret infrastruktur | Melanggar inversion; use case jadi tidak dapat diuji dengan fake. |
| L-3 | `infrastructure` memanggil `application` untuk *logika* (bukan implementasi trait) | Arah dependency terbalik. |
| L-4 | Dua domain module saling bergantung | Siklus. Tarik antarmuka ke `application`. |
| L-5 | `apps/*` mengimpor `infrastructure` secara langsung untuk query | Query hanya lewat use case. |
| L-6 | `api-contracts` bergantung pada `domain` atau `application` | Kontrak harus stabil dan tidak menyeret aturan bisnis ke klien. |
| L-7 | `test-support` muncul di dependency non-dev | Bocor ke binary produksi. |

### 5.2 Verifikasi otomatis

```powershell
# Gagal bila domain menyentuh framework/DB.
cargo tree -p lingua-domain --edges normal | Select-String -Pattern 'dioxus|axum|sqlx|tokio'

# Deteksi siklus dependency.
cargo metadata --format-version 1 | Out-File -Encoding utf8 metadata.json
deny check bans

# Lisensi & advisory.
cargo deny check
```

Angka `1.100` pada MSRV membuat `cargo` akan menolak dependency yang membutuhkan
Rust lebih baru — pengaman otomatis terhadap drift.

---

## 6. Kapan Membuat Crate Baru?

Keputusan ini sering salah arah di kedua ekstrem. Kriteria berikut mengikat.

### 6.1 **Buat crate baru** hanya bila minimal dua terpenuhi

| Kriteria | Penjelasan |
| --- | --- |
| **Batas dependency berbeda** | Modul butuh (atau harus dilarang memakai) dependency yang berbeda dari crate induknya. Contoh: `domain` harus bebas `sqlx` → wajib crate sendiri. |
| **Target kompilasi berbeda** | Hanya untuk wasm, hanya untuk native, atau hanya untuk Android. |
| **Siklus yang harus diputus** | Dua modul saling butuh; memisahkan antarmuka ke crate sendiri memutus siklus. |
| **Waktu kompilasi** | Mengubah satu modul memicu rebuild crate besar secara konsisten. |

### 6.2 **Cukup tambah modul** bila

- Batas dependency dan target sama dengan crate induk.
- Tidak ada siklus.
- Fungsinya masih satu tanggung jawab kohesif.

**Contoh penerapan.** Menambahkan jenis exercise baru → **modul** di
`crates/learning-engine/src/exercises/`, bukan crate baru. Menambahkan provider
pembayaran → **modul** di `crates/infrastructure/src/payments/`, dengan port
dideklarasikan di `application`. Menambahkan dukungan WebSocket realtime yang butuh
runtime terpisah dan dependency berbeda → kandidat **crate baru**.

**Ambang praktis:** bila sebuah modul melewati ~500 baris dan mulai mencampur dua
alasan untuk berubah, pecah menjadi modul. Bila ia mulai butuh dependency yang
dilarang di crate induk, naikkan menjadi crate.

### 6.3 Sebelum menambah crate (checklist wajib)

Mengacu `AGENTS.md` §4:

1. Masih aktif dipelihara.
2. Kompatibel dengan Rust 1.100 dan Dioxus 0.7.10.
3. Lisensi MIT/Apache-2.0 compatible.
4. `cargo audit` bersih.
5. Benar-benar perlu — bukan karena "mungkin nanti berguna".

---

## 7. Contoh Isi Modul

Bentuk direktori internal mengikuti pola yang sama di seluruh workspace:
`mod.rs` (atau file bernama sama dengan modul) sebagai permukaan publik, dan
submodul untuk detail.

### 7.1 `crates/domain`

```text
crates/domain/
├── Cargo.toml
└── src/
    ├── lib.rs
    ├── error.rs                 # DomainError (thiserror)
    ├── identity/
    │   ├── mod.rs               # re-export permukaan publik
    │   ├── user.rs              # aggregate User
    │   ├── email.rs             # value object Email (invariant format)
    │   └── role.rs              # Role, PermissionSet
    ├── catalog/
    │   ├── mod.rs
    │   ├── language.rs
    │   ├── course.rs
    │   ├── unit.rs
    │   └── lesson.rs
    ├── learning/
    │   ├── mod.rs
    │   ├── enrollment.rs
    │   ├── attempt.rs
    │   └── scoring.rs
    └── gamification/
        ├── mod.rs
        ├── xp_ledger.rs
        └── streak.rs
```

**Contoh modul `email.rs`:**

```rust
// crates/domain/src/identity/email.rs — RENCANA
use crate::error::DomainError;

/// Email yang sudah dinormalisasi (trim + lowercase).
/// Invariant: selalu mengandung tepat satu '@' dan domain tidak kosong.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Email(String);

impl Email {
    pub fn parse(raw: &str) -> Result<Self, DomainError> {
        let normalized = raw.trim().to_lowercase();
        let (local, domain) = normalized
            .split_once('@')
            .ok_or(DomainError::InvalidEmail)?;
        if local.is_empty() || domain.is_empty() || domain.contains('@') {
            return Err(DomainError::InvalidEmail);
        }
        Ok(Self(normalized))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}
```

Perhatikan: tidak ada `unwrap()`, tidak ada I/O, dan invariant dijamin oleh tipe —
pemanggil tidak mungkin mendapatkan `Email` yang tidak valid.

### 7.2 `crates/application`

```text
crates/application/
├── Cargo.toml
└── src/
    ├── lib.rs
    ├── ports/
    │   ├── mod.rs
    │   ├── user_repository.rs
    │   ├── lesson_repository.rs
    │   ├── media_storage.rs
    │   ├── cache.rs
    │   └── clock.rs
    ├── auth/
    │   ├── mod.rs
    │   ├── register.rs          # RegisterUser use case
    │   └── login.rs
    └── learning/
        ├── mod.rs
        └── submit_attempt.rs
```

### 7.3 `crates/infrastructure`

```text
crates/infrastructure/
├── Cargo.toml
└── src/
    ├── lib.rs
    ├── persistence/
    │   ├── mod.rs
    │   ├── pg_user_repository.rs
    │   └── pg_lesson_repository.rs
    ├── storage/
    │   └── s3_media_storage.rs
    ├── cache/
    │   └── valkey_cache.rs
    └── email/
        └── smtp_notifier.rs
```

### 7.4 `apps/api-server`

```text
apps/api-server/
├── Cargo.toml
└── src/
    ├── main.rs                  # dioxus::serve + perakitan
    ├── config.rs                # pemuatan env → tipe kuat
    ├── state.rs                 # AppState (Arc<dyn Port>)
    ├── middleware/
    │   ├── mod.rs
    │   ├── request_id.rs
    │   ├── tracing.rs
    │   ├── auth.rs
    │   └── rate_limit.rs
    ├── routes/
    │   ├── mod.rs               # api_router(): nest /api/v1
    │   ├── v1/
    │   │   ├── mod.rs
    │   │   ├── auth.rs
    │   │   ├── courses.rs
    │   │   ├── lessons.rs
    │   │   └── health.rs
    │   └── error.rs             # ApiError → Problem Details
    └── worker/
        ├── mod.rs
        └── email_worker.rs
```

**Contoh perakitan route** (menunjukkan sintaks path Axum 0.8 dengan `{id}`):

```rust
// apps/api-server/src/routes/mod.rs — RENCANA
use axum::{routing::{get, post}, Router};

pub fn api_router() -> Router<crate::state::AppState> {
    Router::new()
        .route("/health/live",  get(crate::routes::v1::health::live))
        .route("/health/ready", get(crate::routes::v1::health::ready))
        // Axum 0.8 memakai {id}, BUKAN :id (breaking change dari 0.7).
        .route("/courses",      get(crate::routes::v1::courses::list))
        .route("/courses/{id}", get(crate::routes::v1::courses::detail))
        .route("/lessons/{lesson_id}/attempts", post(crate::routes::v1::lessons::submit))
}
```

> **Catatan sintaks.** Axum 0.8 mengubah path parameter dari `:id` menjadi `{id}`.
> Menulis `:id` pada 0.8 adalah kesalahan. Ini terverifikasi pada dokumentasi resmi
> Axum 0.8.

---

## 8. Konvensi Penamaan

| Entitas | Konvensi | Contoh |
| --- | --- | --- |
| Crate | `kebab-case`, prefix `lingua-` di `Cargo.toml` | `lingua-domain` di folder `crates/domain` |
| Modul | `snake_case`, singular untuk konsep, plural untuk koleksi | `identity`, `ports` |
| File | `snake_case.rs`, satu konsep utama per file | `user_repository.rs` |
| Tipe | `PascalCase` | `LessonAttempt` |
| Fungsi | `snake_case` | `submit_attempt` |
| Route REST | plural | `/api/v1/courses` |
| Tabel/kolom DB | `snake_case` | `lesson_attempts` |
| Migration | `NNNN_nama_snake_case.sql` | `0001_create_users.sql` |

**Batas ukuran.** Modul > ~500 baris atau fungsi > 60 baris adalah sinyal untuk
dipecah (`AGENTS.md` §5.10). Ini *sinyal*, bukan hukum mutlak — tetapi harus
dipertimbangkan sadar, bukan diabaikan.

---

## 9. File yang Wajib Di-commit

| File | Alasan |
| --- | --- |
| `Cargo.lock` | Binary/aplikasi: reproducibility. **Wajib** menurut `AGENTS.md` §3.2. |
| `rust-toolchain.toml` | Keseragaman toolchain. |
| `.cargo/config.toml` | Memuat perbaikan `rust-lld` yang kritis (D-02). |
| `.env.example` | Kontrak nama variabel environment. |
| `migrations/*.sql` | Riwayat schema, append-only. |

**Tidak boleh di-commit:** `.env`, `target/`, artefak build Android, kredensial,
dump database berisi data nyata.

---

## 10. Dependency

| Crate/alat | Versi | Catatan |
| --- | --- | --- |
| Rust | stable (channel `stable`) | Referensi 1.100; MSRV efektif 1.94.0. |
| Cargo | ≥ 1.100 | Mendukung `workspace.dependencies`. |
| `cargo-deny` | terkini | Verifikasi lisensi, advisory, ban. |

---

## 11. Security Consideration

| Risiko | Mitigasi |
| --- | --- |
| Aturan dependency dilanggar diam-diam | `cargo tree` + `cargo deny` di CI; kegagalan memblokir merge. |
| `test-support` bocor ke produksi | Didaftarkan `[dev-dependencies]`; diverifikasi di CI. |
| Secret masuk ke crate library | Secret hanya dibaca di `api-server` dari env, lalu di-inject sebagai tipe konfigurasi. |
| Dependency tidak terkurasi | Checklist §6.3 sebelum menambah crate. |
| Path traversal / akses file | Tidak ada endpoint yang menyajikan path filesystem arbitrer; media lewat presigned URL. |
| Boundary crate dianggap batas keamanan | Batas crate adalah batas **desain**, bukan batas keamanan. Otorisasi tetap di-enforce di use case, bukan di visibilitas modul. |

Poin terakhir penting: memisahkan crate **tidak** menggantikan pengecekan permission.
Modul yang tidak dapat dikompilasi bukan berarti data aman.

---

## 12. Acceptance Criteria

- [ ] `Cargo.toml` root ada sebagai virtual manifest dengan `workspace.dependencies`
      berisi seluruh versi terpin.
- [ ] Seluruh crate pada §2 ada dan terdaftar sebagai member workspace.
- [ ] `cargo metadata` menunjukkan tidak ada siklus dependency.
- [ ] `cargo tree -p lingua-domain` tidak memuat `dioxus`, `axum`, `sqlx`, `tokio`.
- [ ] Tidak ada crate yang menuliskan versi dependency secara literal; semuanya
      `{ workspace = true }`.
- [ ] `test-support` hanya muncul di `[dev-dependencies]`.
- [ ] `Cargo.lock` ter-commit.
- [ ] Struktur direktori aktual cocok dengan §2 (selisih harus didokumentasikan).
- [ ] Route API memakai sintaks `{id}` (Axum 0.8), bukan `:id`.

---

## 13. Referensi

- `AGENTS.md` §4 (struktur & arah dependency), §5 (konvensi kode).
- `docs/00-discovery/01-repository-audit.md` §4.
- `docs/02-architecture/system-architecture.md` §4.
- `docs/02-architecture/technology-stack.md`.
- `docs/adr/0001-rust-first-architecture.md`.
- The Cargo Book — Workspaces: <https://doc.rust-lang.org/cargo/reference/workspaces.html>
- Axum 0.8.9 routing: <https://docs.rs/axum/0.8.9/axum/routing/struct.Router.html>
- `cargo-deny`: <https://embarkstudios.github.io/cargo-deny/>
