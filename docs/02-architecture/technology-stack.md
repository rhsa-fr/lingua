# Technology Stack — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/technology-stack.md` |
| Versi | 1.1 (revisi frontend web, 2027-01-01) |
| Tanggal | 2026-12-07 (Asia/Jakarta); direvisi 2027-01-01 |
| Status | **Sebagian terimplementasi** — crate Rust dan `apps/web` (Next.js) sudah ada |
| Keputusan terkait | D-01, D-02, D-06, ADR-0001, ADR-0002, ADR-0003 |

> **Pernyataan status.** Versi crate Rust di bawah adalah baseline terpin sejak
> 2026-12-07 dan kini sudah dipakai workspace; nomor versi frontend web ditambahkan
> dari implementasi 2027-01-01. Perubahan arsitektur frontend web learner (Dioxus →
> Next.js 16.5.3) diatur oleh [ADR-0002](../adr/0002-nextjs-web-frontend.md); bagian
> Dioxus di dokumen ini berlaku untuk rencana admin/mobile dan sebagai catatan historis.

---

## 1. Tujuan

1. Menetapkan **satu set versi** yang kompatibel dan saling mengunci, sehingga tidak
   ada drift antar crate di workspace.
2. Mendokumentasikan **alasan** setiap pilihan utama dan **alternatif yang ditolak**,
   agar keputusan tidak dibuka ulang tanpa alasan baru.
3. Menetapkan **MSRV** (Minimum Supported Rust Version) aktual berdasarkan dependency
   tertinggi — bukan berdasarkan tebakan.
4. Mendaftarkan **risiko** versi terpin dan rencana penanganannya.

**Ruang lingkup:** bahasa, framework, database, cache, storage, observability, tooling,
dan batasan versi.
**Di luar ruang lingkup:** detail konfigurasi runtime (`docs/10-devops/*`), desain
schema database (`docs/03-database/*`).

---

## 2. Prinsip Pemilihan Teknologi

Seluruh keputusan di bawah mengikuti lima filter berikut, sesuai `AGENTS.md` §4:

1. **Masih aktif dipelihara** — ada rilis dalam 12 bulan terakhir.
2. **Kompatibel** dengan Rust 1.100 (backend/crate), Next.js 16.5.3 + React 19.3.1
   (`apps/web`), dan Dioxus 0.7.10 untuk rencana admin/mobile.
3. **Lisensi** MIT/Apache-2.0 compatible.
4. **Bersih dari advisory** yang diketahui (`cargo audit` untuk Rust; `npm audit`
   untuk `apps/web`).
5. **Benar-benar diperlukan** — bukan spekulatif.

Teknologi yang **dilarang** oleh `AGENTS.md` §2 tidak dibahas sebagai alternatif serius
di sini: Laravel/PHP, Flutter sebagai mobile utama, Node.js sebagai backend utama,
Vue/Angular, React/Next di luar `apps/web`, dan Dioxus 0.8 alpha/beta sebagai baseline.
Next.js + React **diizinkan khusus untuk `apps/web`** sesuai ADR-0002.

---

## 3. Tabel Stack Terpin

### 3.1 Runtime & bahasa

| Komponen | Versi terpin | Crate / image | Alasan | Alternatif ditolak |
| --- | --- | --- | --- | --- |
| Rust | `stable` (referensi 1.100.0) | toolchain | Bahasa backend, domain, dan crate inti; keamanan memori tanpa GC. | Go (ekosistem ekosistem Rust/Axum lebih matang di sini), TypeScript fullstack untuk backend (dilarang). |
| Edition | `2024` | — | Dipakai workspace (`Cargo.toml`); didukung toolchain stabil terpin. | `2021` — tidak diperlukan untuk kode baru. |
| Tokio | `1.54` (`1.54.1`) | `tokio` | Runtime async standar; dipakai Axum & SQLx. | `async-std` — ekosistem Axum lebih matang di Tokio. |

### 3.2 Presentation

| Komponen | Versi terpin | Alasan | Alternatif ditolak |
| --- | --- | --- | --- |
| Next.js | `16.5.3` (App Router) | Framework frontend **web learner** (`apps/web`) — routing, build/typecheck, `next/font`; ADR-0002. | **Vite + React SPA** — routing/SSR harus dirakit sendiri. **Nuxt/SvelteKit** — tidak memberi keuntungan berarti untuk slice ini. |
| React | `19.3.1` | Runtime UI `apps/web` dengan ekosistem komponen terluas. | Preact — kompatibilitas ekosistem lebih sempit. |
| TypeScript | `^5` (strict) | Cermin tipe DTO di `src/lib/types.ts`, dicek saat `npm run build`. | JavaScript tanpa tipe — kontrak API mudah menyimpang. |
| Tailwind CSS | `4.3.3` | Styling utilitas + token desain di `globals.css`. | CSS-in-JS runtime — menambah beban dan lapisan. |
| HeroUI v3 (`@heroui/react` + `@heroui/styles`) | `3.2.9` | Komponen UI aksesibel siap pakai (React Aria) di atas Tailwind v4; gaya di-override lewat token di `globals.css`. ADR-0008. | MUI/Ant/Chakra — bundle besar dan gaya sulit disesuaikan. shadcn/ui — terlalu minim komponen siap pakai untuk perombakan visual. |
| Animasi & angka | `motion` `15.1.0`, `@number-flow/react` `0.6.2` | Transisi/illustrasi gerak yang menghormati `prefers-reduced-motion` dan counter angka statistik/XP. | GSAP — sistem animasi ganda; animasi CSS ad-hoc tanpa kontrol reduced-motion. |
| Notifikasi & perayaan | `sonner` `2.0.8`, `canvas-confetti` `1.9.4` | Toast aksesibel untuk aksi (enroll) dan confetti lulus yang dimuat dinamis. | Alert buatan sendiri — kurang aksesibel; library toast lain — integrasi lebih berat. |
| `lucide-react` | `^1.98.0` | Ikon ringan dan konsisten. | Font ikon / SVG ad-hoc. |
| Dioxus (rencana admin/mobile) | `=0.7.10` | Target admin dan mobile Android di masa depan (belum ada di repo). | **Dioxus 0.8 alpha** — tidak boleh jadi baseline produksi. **Leptos** — SSR bagus tetapi tanpa target mobile matang. **Yew** — tidak ada jalur mobile. |
| Dioxus CLI (`dx`) | `=0.7.10` | Wajib **sama persis** dengan library bila admin/mobile dibangun. | `trunk` — tidak menangani fullstack/mobile. |
| Target wasm (rencana admin/mobile) | `wasm32-unknown-unknown` | Target wasm standar untuk Dioxus Web. | — |

### 3.3 Backend

| Komponen | Versi terpin | Alasan | Alternatif ditolak |
| --- | --- | --- | --- |
| Axum | `0.8.9` | Router REST `/api/v1` untuk seluruh klien; berjalan sebagai proses API sendiri dan diakses `apps/web` lewat HTTP + CORS (ADR-0002). | **Actix-web** — ekosistem middleware lebih sempit. **Rocket** — ekosistem lebih kecil. **Poem/Salvo** — tidak memberi keuntungan berarti. |
| Tower / tower-http | kompatibel Axum 0.8 | Middleware (trace, CORS, compression, limit). | Middleware buatan sendiri — duplikasi & rawan bug. |
| Serde | `1`, features `derive` | De/Serialisasi JSON. | `minicbor` dkk — tidak relevan untuk JSON API. |

### 3.4 Data

| Komponen | Versi terpin | Alasan | Alternatif ditolak |
| --- | --- | --- | --- |
| PostgreSQL | **17** | Fitur yang dibutuhkan: `TIMESTAMPTZ`, constraint `CHECK`/`UNIQUE`, partial index, JSONB bervalidasi, `pg_stat_statements`. | MySQL (constraint & tipe lebih lemah), SQLite (tidak cocok untuk konkurensi produksi). |
| SQLx | `0.9.1` | Query compile-time checked (`query!`/`query_as!`), `sqlx::migrate!`, pool async tanpa ORM berat. | **Diesel** — sinkron & ORM-style; kurang cocok async. **SeaORM** — abstraksi lebih tebal, sulit kontrol SQL. |
| Valkey | **8** (`valkey/valkey:8-alpine`) | Cache, rate-limit counter, job queue. Redis-compatible, lisensi BSD. | Redis (cocok, tetapi Valkey dipilih untuk lisensi). Memcached (tanpa struktur data/queue). |

### 3.5 Storage, email, keamanan

| Komponen | Versi | Alasan | Alternatif ditolak |
| --- | --- | --- | --- |
| S3-compatible (MinIO dev) | MinIO terbaru | API S3 standar; dapat dipindah ke AWS S3/R2 tanpa ubah kode. | Filesystem lokal — tidak skalabel & rawan path traversal. |
| SMTP | `lettre` `0.11` (Tokio + rustls) | Pengiriman email verifikasi/reset password di staging/production; Mailpit (dev) tetap tersedia di `docker-compose.yml`. Dev tanpa `SMTP_HOST` memakai outbox `.eml` (`OutboxEmailSender`). | Log-only — menyembunyikan kegagalan pengiriman; `UnconfiguredEmailSender` dipakai hanya untuk test/komposisi tanpa email dan register menjawab `503` (ADR-0009). |
| Timezone | `chrono-tz` `0.10` | Validasi IANA timezone pada preferensi learner dan konversi batas hari lokal. | Offset tetap / hanya UTC — tidak cukup untuk streak dan kuota review harian. |
| Argon2id | `argon2` crate, params env | Baseline OWASP; memory-hard. **Wajib `spawn_blocking`**. | bcrypt (batas 72 byte, memory-hard lemah), scrypt (kurang standar di ekosistem Rust). |
| Token | Opaque access + refresh token (hash SHA-256 di DB), refresh dirotasi | Sesi server-side dapat dicabut seketika; saat ini disimpan di `localStorage` web (hardening cookie HttpOnly tetap rencana ADR-0002). | JWT stateless — tidak bisa logout/pencabutan seketika tanpa daftar blokir. |
| Rate limit auth | PostgreSQL `rate_limit_counters` (fixed window) | Atomik lintas proses tanpa layanan tambahan; `Retry-After` disertakan (ADR-0009). | Redis/Valkey — tetap target jangka menengah setelah adapter cache di-wire. |

### 3.6 Observability

| Komponen | Versi | Alasan |
| --- | --- | --- |
| `tracing` | `0.1` | Structured, async-aware, terintegrasi `tower-http`. |
| `tracing-subscriber` | `0.3` | Layer JSON/pretty; sesuai `LOG_FORMAT`. |
| OpenTelemetry (OTLP) | opsional via `OTEL_EXPORTER_OTLP_ENDPOINT` | Kosong = ekspor mati; tidak memaksa infra observability di dev. |

### 3.7 Tooling & CI

| Komponen | Versi | Alasan |
| --- | --- | --- |
| Docker + Compose | Compose v5 | Konsisten dev/CI. `docker-compose.yml` **sudah ada**. |
| GitHub Actions | — | `ubuntu-latest` (API, DB), `windows-latest` (GNU+rust-lld), `macos-14` (iOS deferred). |
| `cargo-deny` | terkini | Lisensi, advisory, ban dependency. |
| `cargo-audit` | terkini | Advisory keamanan. |

---

## 4. Tabel Ringkas Versi

| Crate / image | Versi terpin | Sumber verifikasi | Tanggal verifikasi |
| --- | --- | --- | --- |
| `next` | **16.5.3** | npm (scaffold `apps/web`) | 2027-01-01 |
| `react` / `react-dom` | **19.3.1** | npm (`apps/web`) | 2027-01-01 |
| `tailwindcss` / `@tailwindcss/turbopack` | **4.3.3** | npm (`apps/web`) | 2027-01-01 |
| `@heroui/react` / `@heroui/styles` | **3.2.9** | npm (`apps/web`) | 2027-01-01 |
| `motion` | **15.1.0** | npm (`apps/web`) | 2027-01-01 |
| `@number-flow/react` | **0.6.2** | npm (`apps/web`) | 2027-01-01 |
| `canvas-confetti` | **1.9.4** | npm (`apps/web`) | 2027-01-01 |
| `sonner` | **2.0.8** | npm (`apps/web`) | 2027-01-01 |
| `lucide-react` | `^1.98.0` | npm (`apps/web`) | 2027-01-01 |
| `dioxus` (rencana admin/mobile) | **0.7.10** | crates.io API | 2026-12-07 |
| `dioxus-cli` (rencana admin/mobile) | **0.7.10** | audit §8 | 2026-12-07 |
| `axum` | **0.8.9** | crates.io API | 2026-12-07 |
| `sqlx` | **0.9.1** | crates.io API | 2026-12-07 |
| `tokio` | **1.54** (1.54.1) | crates.io API | 2026-12-07 |
| `serde` | 1.x | — | — |
| `tracing` | 0.1.x | — | — |
| `tracing-subscriber` | 0.3.x | — | — |
| `thiserror` | 2.x | — | — |
| `uuid` | 1.x (`v7`) | — | — |
| PostgreSQL | `postgres:17-alpine` | `docker-compose.yml` | — |
| Valkey | `valkey/valkey:8-alpine` | `docker-compose.yml` | — |
| MinIO | `minio/minio:latest` | `docker-compose.yml` | — |
| Mailpit | `axllent/mailpit:latest` | `docker-compose.yml` | — |

> **Catatan pin.** Untuk dependency yang memengaruhi kompatibilitas antar proses
> (Dioxus library vs CLI), pin memakai `=`. Untuk yang lain, pin minor (`0.8.9`,
> `0.9.1`) dengan `Cargo.lock` ter-commit sebagai pengunci sebenarnya.

---

## 5. MSRV — Angka Aktual

MSRV workspace ditentukan oleh **dependency dengan `rust-version` tertinggi**, bukan
oleh Rust terbaru yang kebetulan terpasang. Verifikasi dari metadata crates.io:

| Crate | `rust-version` | Versi |
| --- | --- | --- |
| **`sqlx`** | **1.94.0** | 0.9.1 ← **tertinggi** |
| `tokio` | 1.85 | 1.54.1 |
| `dioxus` | 1.83.0 | 0.7.10 |
| `axum` | 1.80 | 0.8.9 |

**Kesimpulan: MSRV efektif = 1.94.0.**

Toolchain referensi adalah **1.100**, sehingga seluruh dependency dapat dikompilasi.
Namun ada konsekuensi yang harus dicatat jujur:

> ⚠️ **Risiko R-MSVR.** `AGENTS.md` §2 mensyaratkan "Rust stable 1.100". Karena
> `sqlx 0.9.1` membutuhkan 1.94.0, **tidak ada konflik** (1.100 > 1.94.0). Tetapi bila
> suatu saat toolchain dipatok tepat di versi < 1.94, build akan gagal. Karena itu
> `rust-toolchain.toml` memakai `channel = "stable"` (bukan pin angka), dan
> `rust-version` workspace harus diset `"1.100"` agar `cargo` menolak dependency
> yang lebih baru secara eksplisit.

**Penting:** dokumen ini **tidak** mengklaim bahwa versi 1.100 sudah diuji membangun
Lingua. Yang dibuktikan pada Phase 0 hanyalah *hello-world* Rust terkompilasi dengan
toolchain GNU + `rust-lld`. Lihat `docs/00-discovery/01-repository-audit.md` §14.

---

## 6. Pin, Constraint Environment, dan Risiko

### 6.1 Constraint environment (bukan keputusan aplikasi)

| Constraint | Dampak | Mitigasi | Mempengaruhi arsitektur? |
| --- | --- | --- | --- |
| Toolchain MSVC rusak (F-01) | Harus memakai `stable-x86_64-pc-windows-gnu` | `rustup default` per-mesin | **Tidak** |
| MinGW `ld` gagal pada path berspasi (F-02) | Link gagal | `.cargo/config.toml` → `linker = "rust-lld"` | **Tidak** |
| `dx` belum terpasang (F-03) | Tidak ada `dx serve`/`dx bundle` | `cargo install dioxus-cli --version 0.7.10 --locked` | **Tidak** |
| Docker daemon mati (F-04) | DB tidak tersedia | Docker Desktop atau WSL2 | **Tidak** |
| iOS butuh macOS (F-07) | Tidak dapat dibangun/diverifikasi lokal | CI `macos-14`, deferred | **Tidak** (hanya urutan fase) |

Kalimat kunci yang harus dipegang: **constraint environment Windows tidak boleh
mengubah keputusan arsitektur aplikasi.** Pilihan GNU + `rust-lld` adalah urusan
mesin developer, bukan sesuatu yang boleh merembes ke desain domain, kontrak API, atau
topologi deployment produksi (yang berjalan di container Linux).

### 6.2 Risiko versi

| ID | Risiko | Dampak | Mitigasi |
| --- | --- | --- | --- |
| **R-01** | Dioxus 0.7.x masih bergerak; API dapat berubah pada patch/minor. | Kode SSR/mobile rusak saat upgrade. | Pin `=0.7.10`; upgrade hanya dengan ADR + review; `dx` dan library selalu sama versi. |
| **R-02** | 0.8 alpha menggoda untuk fitur baru. | Baseline tidak stabil. | **Dilarang** oleh `AGENTS.md`. Migrasi hanya lewat ADR baru setelah 0.8 stabil. |
| **R-03** | Ekosistem mobile Dioxus (audio, secure storage, SQLite lokal) belum matang. | Fitur mobile tertunda. | Abstraksi port (`MediaProvider`) sejak awal; POC sebelum komit fitur. |
| **R-04** | SQLx 0.9 = rilis mayor baru vs 0.8. | Contoh dokumentasi lama tidak berlaku. | Verifikasi ke docs.rs 0.9.1; jangan salin contoh 0.8. |
| **R-05** | MSRV 1.94.0 dari SQLx lebih tinggi dari ekspektasi. | Build gagal pada toolchain lama. | `rust-version` workspace eksplisit; CI memakai stable terbaru. |
| **R-06** | Crates audit compile-time butuh DB hidup (`.sqlx` offline). | CI tanpa DB gagal. | Siapkan `cargo sqlx prepare` + commit `.sqlx/` bila diperlukan. |
| **R-07** | iOS tidak dapat divalidasi lokal. | Klaim palsu bila tidak hati-hati. | **Tidak ada klaim** build iOS; validasi hanya di CI `macos-14`. |

### 6.3 Yang **tidak** dipakai dan alasannya

| Teknologi | Alasan tidak dipakai |
| --- | --- |
| Dioxus 0.8 (alpha/beta/nightly) | Dilarang sebagai baseline produksi. |
| Flutter sebagai mobile utama | Dilarang; rencana mobile memakai Dioxus. |
| Vue/Angular; React/Next di luar `apps/web` | Dilarang; React/Next hanya untuk `apps/web` (ADR-0002). |
| Node.js sebagai backend utama | Dilarang; backend tetap Rust/Axum. |
| Microservices | Prematur; lihat ADR-0003. |
| ORM penuh (Diesel/SeaORM) | Mengaburkan SQL; SQLx memberi kontrol + cek compile-time. |
| `unwrap()`/`expect()` di jalur produksi | Dilarang tanpa invarian terdokumentasi. |

---

## 7. Diagram Hubungan Versi

```mermaid
flowchart TB
    subgraph TOOLCHAIN["Toolchain"]
        RUST["Rust stable 1.100<br/>MSRV efektif 1.94.0"]
        DX["dx 0.7.10<br/>(= library)"]
    end

    subgraph FW["Framework"]
        DIOXUS["dioxus 0.7.10"]
        AXUM["axum 0.8.9"]
        TOWER["tower / tower-http"]
        TOKIO["tokio 1.54"]
    end

    subgraph DATA["Data"]
        SQLX["sqlx 0.9.1"]
        PG[("PostgreSQL 17")]
        VALKEY[("Valkey 8")]
        S3[("S3 / MinIO")]
    end

    subgraph SER["Serialisasi & error"]
        SERDE["serde 1"]
        THISERR["thiserror 2"]
    end

    subgraph OBS["Observability"]
        TRACING["tracing 0.1"]
        TSUB["tracing-subscriber 0.3"]
        OTEL["OTLP (opsional)"]
    end

    RUST --> DIOXUS
    RUST --> AXUM
    RUST --> SQLX
    RUST --> TOKIO
    DX --> DIOXUS

    DIOXUS --> AXUM
    AXUM --> TOKIO
    AXUM --> TOWER
    SQLX --> TOKIO
    SQLX --> PG
    AXUM --> SERDE
    DIOXUS --> SERDE

    AXUM --> TRACING
    TRACING --> TSUB
    TRACING --> OTEL

    VALKEY -.cache/queue.-> AXUM
    S3 -.media.-> AXUM
    THISERR -.error.-> AXUM
```

**Catatan revisi diagram:** diagram di atas menggambarkan baseline crate Rust dan
rencana admin/mobile. Sejak ADR-0002, frontend web learner (`apps/web`) adalah
**Next.js 16.5.3** yang berjalan sebagai proses terpisah dan memanggil `/api/v1` lewat
HTTP (CORS); ia tidak lagi menjadi bagian dari graph Cargo maupun SSR Dioxus. Backend
Axum tetap satu-satunya server API dan tidak bergantung pada Dioxus untuk melayani
`/api/v1`.

---

## 8. Contoh Konkret

**Workspace dependency (satu sumber versi):**

```toml
# Cargo.toml (root) — RENCANA
[workspace.dependencies]
dioxus            = "=0.7.10"
axum              = "0.8.9"
tokio             = { version = "1.54", features = ["full"] }
sqlx              = { version = "0.9.1", features = [
    "runtime-tokio", "tls-rustls", "postgres", "uuid", "chrono", "migrate", "macros",
] }
serde             = { version = "1", features = ["derive"] }
thiserror         = "2"
tracing           = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "json"] }
uuid              = { version = "1", features = ["v7", "serde"] }
```

**Crate anggota memakai versi workspace, bukan versi sendiri:**

```toml
# crates/infrastructure/Cargo.toml — RENCANA
[dependencies]
lingua-application = { path = "../application" }
lingua-domain      = { path = "../domain" }
sqlx               = { workspace = true }
serde              = { workspace = true }
tracing            = { workspace = true }

[dev-dependencies]
lingua-test-support = { path = "../test-support" }
```

**Feature SQLx yang dipilih dan alasannya:**

| Feature | Alasan |
| --- | --- |
| `runtime-tokio` | Runtime yang dipakai. |
| `tls-rustls` | TLS tanpa OpenSSL → tidak butuh toolchain native (penting di Windows GNU). |
| `postgres` | Satu-satunya database. |
| `uuid`, `chrono` | Pemetaan tipe langsung untuk PK dan waktu UTC. |
| `migrate` | `sqlx::migrate!` untuk migrasi. |
| `macros` | `query!`/`query_as!` compile-time checked. |

Pemilihan `tls-rustls` bukan preferensi gaya: memakai `native-tls` akan menuntut
OpenSSL di Windows GNU, yang justru menghidupkan kembali masalah toolchain (F-01/F-02).

---

## 9. Dependency

| Dokumen/alat | Hubungan |
| --- | --- |
| `docs/00-discovery/01-repository-audit.md` §8 | Sumber baseline versi & justifikasi awal. |
| `.cargo/config.toml` | Berisi konsekuensi D-02 (rust-lld). |
| `rust-toolchain.toml` | Channel & target; **tidak** mem-pin triple GNU agar portabel. |
| `docker-compose.yml` | Sumber versi image Postgres/Valkey/MinIO/Mailpit. |
| `docs/02-architecture/system-architecture.md` §13 | Ringkasan dependency per peran arsitektur. |

---

## 10. Security Consideration

| Area | Risiko | Mitigasi |
| --- | --- | --- |
| Supply chain | Dependency berbahaya / tidak terpelihara | `cargo-deny` (advisory, license, ban) di CI. |
| TLS | OpenSSL native di Windows GNU bermasalah & menambah attack surface | `sqlx` dengan `tls-rustls`. |
| Password | Hash lemah / dijalankan di runtime async | Argon2id, params dari env, **wajib** `spawn_blocking`. |
| Secret | Placeholder dev terpakai di produksi | Aplikasi menolak boot bila placeholder terdeteksi pada `APP_ENV=production`. |
| Versi alpha | Framework belum stabil = bug keamanan tak terduga | Dioxus 0.8 alpha dilarang sebagai baseline. |
| Update | Upgrade tanpa review | Upgrade versi = perubahan arsitektur bila menyentuh kontrak → butuh ADR. |
| Observability | Token/PII masuk log | Tipe pembungkus secret tanpa `Debug` reflektif; audit log di review. |

---

## 11. Acceptance Criteria

- [ ] `Cargo.toml` root mendeklarasikan seluruh versi pada §4 di
      `[workspace.dependencies]`.
- [ ] `rust-version` workspace diset `"1.100"`, dan build gagal jika toolchain lebih
      rendah dari 1.94.0.
- [ ] `dioxus` dipin **tepat** `=0.7.10`; `dioxus-cli` yang terpasang juga `0.7.10`
      (dibuktikan `dx --version`).
- [ ] `sqlx` memakai `tls-rustls`, **bukan** `native-tls`.
- [ ] `cargo deny check` bersih (license + advisory + ban).
- [ ] `Cargo.lock` ter-commit dan tidak drift di CI.
- [ ] Tidak ada crate yang menulis versi dependency sendiri.
- [ ] Tidak ada dependency Dioxus 0.8/alpha/nightly di manifest mana pun.
- [ ] `.cargo/config.toml` masih memuat `linker = "rust-lld"` untuk windows-gnu.
- [ ] Tabel §5 (MSRV) diverifikasi ulang setiap kali dependency mayor berubah.

---

## 12. Referensi

**Internal**

- `docs/00-discovery/01-repository-audit.md` §5, §8, §9
- `.cargo/config.toml`, `rust-toolchain.toml`, `docker-compose.yml`, `.env.example`
- `docs/02-architecture/system-architecture.md`
- `docs/adr/0001-rust-first-architecture.md`, `0002-dioxus-framework.md`, `0003-axum-backend.md`

**Eksternal**

- crates.io `dioxus` 0.7.10: <https://crates.io/crates/dioxus> ·
  metadata: <https://crates.io/api/v1/crates/dioxus/0.7.10>
- crates.io `axum` 0.8.9: <https://crates.io/crates/axum> ·
  docs: <https://docs.rs/axum/0.8.9/axum/>
- crates.io `sqlx` 0.9.1: <https://crates.io/crates/sqlx> ·
  docs: <https://docs.rs/sqlx/0.9.1/sqlx/>
- `tokio` 1.54.1: <https://crates.io/crates/tokio>
- Dioxus 0.7 learn: <https://dioxuslabs.com/learn/0.7/>
- PostgreSQL 17: <https://www.postgresql.org/docs/17/>
- Valkey: <https://valkey.io/>
- `cargo-deny`: <https://embarkstudios.github.io/cargo-deny/>
