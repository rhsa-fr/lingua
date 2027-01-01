# Deployment Architecture — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/deployment-architecture.md` |
| Versi | 1.0 (Phase 1 — Documentation First) |
| Tanggal | 2026-12-07 (Asia/Jakarta) |
| Status | **Direncanakan — belum ada Dockerfile maupun manifest produksi** |
| Keputusan terkait | D-03 (satu binary), D-05 (iOS deferred), D-06 (Docker Compose), ADR-0003 |

> **Pernyataan status.** Yang **sudah ada** di repository hanya
> `docker-compose.yml` untuk infrastruktur pengembangan dan
> `infra/docker/postgres-init/01-create-test-db.sql`. **Belum ada** `Dockerfile`,
> manifest produksi, workflow CI, maupun image yang pernah dibangun. Topologi produksi
> di bawah adalah **rencana**, bukan deskripsi kondisi saat ini.

---

## 1. Tujuan

1. Menetapkan **topologi** untuk tiga environment (development, staging, production)
   beserta perbedaan yang disengaja di antaranya.
2. Menetapkan **bentuk artefak deploy**: satu image, satu container aplikasi, karena
   arsitektur D-03 menyatukan SSR dan API dalam satu binary.
3. Mendefinisikan **health/readiness**, **graceful shutdown**, dan **urutan startup**
   yang benar — termasuk mengapa migration bukan bagian dari startup rutin.
4. Menetapkan strategi **rollback** dan **jalur scaling** yang tidak memerlukan
   perubahan arsitektur.

**Ruang lingkup:** container, reverse proxy, TLS, konfigurasi runtime, health check,
shutdown, rollback, scaling, dan pipeline rilis.
**Di luar ruang lingkup:** setup developer harian (`docs/10-devops/development-setup.md`),
isi workflow CI (`docs/10-devops/ci-cd.md`), monitoring detail
(`docs/10-devops/monitoring.md`), dan panduan mitigasi insiden.

---

## 2. Prinsip Deployment

| # | Prinsip | Konsekuensi |
| --- | --- | --- |
| DP-1 | **Satu image aplikasi** | `api-server` memuat SSR + REST. Tidak ada image terpisah untuk web. |
| DP-2 | **Konfigurasi lewat environment** | Image bersifat *stateless* dan identik antar environment. |
| DP-3 | **Secret tidak pernah di image** | Disuntik saat runtime; `.env` tidak di-commit. |
| DP-4 | **Migration eksplisit, bukan otomatis di startup** | Mencegah race saat lebih dari satu replika start bersamaan. |
| DP-5 | **Readiness ≠ liveness** | Readiness mencerminkan kemampuan melayani; liveness hanya "proses hidup". |
| DP-6 | **Shutdown anggun** | Request berjalan diselesaikan; koneksi DB ditutup setelahnya. |
| DP-7 | **DB/cache/storage sebagai layanan terkelola di produksi** | Tidak menjalankan database di dalam container aplikasi. |
| DP-8 | **Artefak immutable + rollback by tag** | Rollback = deploy tag sebelumnya, bukan mengubah image. |

---

## 3. Environment

### 3.1 Perbandingan

| Aspek | Development | Staging | Production |
| --- | --- | --- | --- |
| Tujuan | Iterasi lokal | Verifikasi pra-rilis | Melayani pengguna |
| Host | Windows 11 (host developer) | Linux container | Linux container |
| Aplikasi dijalankan | `dx serve` / `cargo run` di host | Container | Container |
| PostgreSQL | `postgres:17-alpine` (Compose) | Terkelola | Terkelola, HA |
| Valkey | `valkey/valkey:8-alpine` (Compose) | Terkelola | Terkelola |
| Object storage | MinIO (Compose) | S3-compatible | S3-compatible |
| SMTP | Mailpit (Compose) | Relay nyata / sandbox | Relay nyata |
| TLS | Tidak (HTTP lokal) | Ya | Ya, wajib |
| `APP_ENV` | `development` | `staging` | `production` |
| `LOG_FORMAT` | `pretty` | `json` | `json` |
| `AUTH_COOKIE_SECURE` | `false` | `true` | `true` |
| Migration | Manual (`sqlx migrate run`) | Step rilis | Step rilis |
| Data | Seed/fixture | Anonim/sintetis | Nyata |

**Catatan penting:** `docker-compose.yml` yang ada menyatakan secara eksplisit bahwa
file tersebut **hanya untuk development dan integration test**, dan bahwa produksi
memakai manifest terpisah di `infra/deployment/`. Manifest tersebut **belum dibuat**.

### 3.2 Constraint host Windows (development)

| Constraint | Dampak pada deployment |
| --- | --- |
| Toolchain GNU + `rust-lld` (D-01, D-02) | **Hanya** memengaruhi build lokal. Image produksi dibangun di Linux. |
| iOS tidak dapat dibangun di Windows (F-07) | Build iOS hanya di CI `macos-14`; bukan bagian dari image server. |
| Docker daemon bisa mati (F-04) | Dev butuh Docker Desktop aktif atau fallback WSL2. |

Kalimat yang harus dipegang: **constraint environment Windows tidak mengubah
topologi deployment produksi.** Produksi berjalan di container Linux; tidak ada
`rust-lld`, tidak ada path berspasi, tidak ada MSVC.

---

## 4. Diagram Deployment

### 4.1 Production

```mermaid
flowchart TB
    subgraph USERS["Pengguna"]
        BR["Browser<br/>web + admin"]
        MOB["Aplikasi Android"]
    end

    subgraph EDGE["Edge / DNS"]
        DNS["DNS + CDN"]
        LB["Load balancer<br/>TLS termination"]
    end

    subgraph APPTIER["Tier aplikasi"]
        direction LR
        APP1["api-server #1<br/>Axum + Dioxus SSR"]
        APP2["api-server #2<br/>Axum + Dioxus SSR"]
    end

    subgraph MANAGED["Layanan terkelola (private network)"]
        PG[("PostgreSQL 17<br/>primary + replica")]
        VK[("Valkey 8")]
        OBJ[("S3-compatible<br/>object storage")]
        SMTP["SMTP relay"]
    end

    subgraph OBS["Observability"]
        LOGS["Log aggregation"]
        MET["Metrics / Prometheus"]
        TRACE["Trace collector (OTLP)"]
    end

    BR --> DNS --> LB
    MOB --> LB
    LB --> APP1
    LB --> APP2

    APP1 --> PG
    APP2 --> PG
    APP1 --> VK
    APP2 --> VK
    APP1 --> OBJ
    APP2 --> OBJ
    APP1 --> SMTP

    APP1 -.-> LOGS
    APP2 -.-> LOGS
    APP1 -.-> MET
    APP2 -.-> MET
    APP1 -.-> TRACE
    APP2 -.-> TRACE
```

**Mengapa dua replika dan bukan satu.** Bukan karena beban, melainkan karena
*rolling deploy*: dengan satu replika, setiap rilis berarti downtime. Dengan dua,
satu dapat dihentikan anggun sementara yang lain melayani.

**Mengapa tidak ada worker terpisah.** Worker berjalan sebagai task Tokio di dalam
`api-server` (§6). Ini konsekuensi langsung dari modular monolith (D-03). Bila nanti
perlu dipisah, worker sudah hanya berbicara lewat port — jadi ekstraksi tidak
memerlukan perubahan pada domain.

### 4.2 Development

```mermaid
flowchart TB
    subgraph HOST["Host Windows 11"]
        DX["dx serve<br/>(hot reload)"]
        CARGO["cargo run -p api-server"]
    end

    subgraph COMPOSE["Docker Compose — network lingua_net"]
        PG[("postgres:17-alpine<br/>:5432")]
        VK[("valkey/valkey:8-alpine<br/>:6379")]
        MINIO[("minio<br/>:9000 / :9001")]
        PIT["mailpit<br/>:1025 / :8025"]
    end

    DX --> CARGO
    CARGO --> PG
    CARGO --> VK
    CARGO --> MINIO
    CARGO --> PIT
```

Nama service, port, network (`lingua_net`), dan volume (`lingua_postgres_data`,
`lingua_valkey_data`, `lingua_minio_data`) mengikuti `docker-compose.yml` yang sudah ada.

---

## 5. Artefak Deploy

### 5.1 Bentuk image

Karena D-03 menyatukan SSR dan API, hanya ada **satu** image aplikasi:

| Artefak | Isi | Catatan |
| --- | --- | --- |
| `lingua-api-server` | Binary `api-server` + aset web/admin yang sudah dibangun | Satu-satunya image runtime. |
| `lingua-migrate` | Binary migrator (atau image sama dengan subcommand) | Dijalankan sebagai langkah rilis, bukan service permanen. |

**Yang tidak ada:** image terpisah untuk `web`, `admin`, atau worker. `web` dan
`admin` dikompilasi ke wasm lalu disajikan oleh `api-server`; worker adalah task di
dalamnya.

### 5.2 Multi-stage build (rencana)

```dockerfile
# Dockerfile — RENCANA, belum ada di disk.
# ── Stage 1: build aset wasm (web + admin) ──────────────────────────────────
FROM rust:1.100-bookworm AS wasm
# dx harus SAMA versi dengan library: =0.7.10
RUN cargo install dioxus-cli --version 0.7.10 --locked --root /dx
RUN rustup target add wasm32-unknown-unknown
WORKDIR /src
COPY . .
RUN /dx/bin/dx build --platform web --release

# ── Stage 2: build binary server ────────────────────────────────────────────
FROM rust:1.100-bookworm AS server
WORKDIR /src
COPY . .
RUN cargo build --release -p api-server

# ── Stage 3: runtime minimal ────────────────────────────────────────────────
FROM debian:bookworm-slim AS runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# Jangan pernah berjalan sebagai root.
RUN useradd --system --uid 10001 --no-create-home lingua
COPY --from=server /src/target/release/api-server /usr/local/bin/api-server
COPY --from=wasm   /src/target/dx/... /srv/public
USER lingua
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/api-server"]
```

**Alasan `ca-certificates` saja:** `sqlx` memakai `tls-rustls`, sehingga **tidak**
diperlukan OpenSSL di image runtime. Ini juga alasan image dapat berbasis
`debian:bookworm-slim` alih-alih image Rust penuh — mengurangi ukuran dan attack
surface.

> **Catatan pinning.** Image builder harus memakai Rust versi yang memenuhi MSRV
> **1.94.0**. Tag `rust:1.100-bookworm` dipakai sesuai `rust-toolchain.toml`; bila tag
> itu belum tersedia di registry pada saat implementasi, gunakan tag minor terdekat
> yang ≥ 1.94.0 dan catat di `docs/10-devops/ci-cd.md`.

### 5.3 Non-root dan filesystem read-only

Container berjalan sebagai UID `10001`, dengan root filesystem read-only bila
memungkinkan (`--read-only` + tmpfs untuk direktori sementara). Aplikasi tidak menulis
file ke disk: media ke object storage, log ke stdout.

---

## 6. Konfigurasi Runtime

Sumber tunggal nama variabel adalah `.env.example`. Nilai kritis di bawah **wajib**
berbeda di produksi.

| Variabel | Prod | Catatan |
| --- | --- | --- |
| `APP_ENV` | `production` | Mengaktifkan penolakan placeholder. |
| `APP_BIND_ADDR` | `0.0.0.0:8080` | Di container, bind ke semua interface. |
| `DATABASE_URL` | Secret | Dari secret manager. |
| `AUTH_ACCESS_TOKEN_SECRET` | Secret ≥ 32 byte | **Wajib** diganti dari placeholder. |
| `AUTH_REFRESH_TOKEN_SECRET` | Secret ≥ 32 byte | Wajib berbeda dari access secret. |
| `AUTH_COOKIE_SECURE` | `true` | `false` di produksi = startup gagal. |
| `LOG_FORMAT` | `json` | Untuk agregasi log. |
| `CORS_ALLOWED_ORIGINS` | Domain nyata | Bukan `localhost`. |
| `S3_FORCE_PATH_STYLE` | `false` di S3 nyata | `true` untuk MinIO. |

**Aturan startup keras:** bila `APP_ENV=production` dan salah satu secret masih sama
dengan nilai placeholder di `.env.example`, aplikasi **menolak start** dan menulis log
error yang tidak memuat nilai secret itu sendiri.

---

## 7. Health, Readiness, dan Metrik

Endpoint kesehatan berada di bawah `/api/v1` agar melewati middleware yang sama dan
tunduk pada satu kontrak. Rencana route:

| Endpoint | Tujuan | Perilaku |
| --- | --- | --- |
| `GET /api/v1/health/live` | Liveness probe | Mengembalikan `200` bila proses hidup. **Tidak** menyentuh DB. |
| `GET /api/v1/health/ready` | Readiness probe | `200` bila DB dapat di-query (`SELECT 1`) **dan** skema migrasi terkini. Selain itu `503`. |
| `GET /metrics` | Scrape Prometheus | Dimatikan bila `METRICS_ENABLED=false`. |

**Mengapa liveness tidak menyentuh DB.** Bila liveness ikut gagal saat DB bermasalah,
orkestrator akan me-restart container aplikasi terus-menerus — padahal aplikasi tidak
bersalah. Yang benar: liveness tetap `200` (proses sehat), readiness `503` (jangan
kirim trafik), dan DB diperbaiki.

**Mengapa readiness memeriksa versi migrasi.** Menerima trafik dengan skema usang
menghasilkan error 500 yang membingungkan. Lebih baik tidak siap dan ditahan di luar
rotasi.

`docker-compose.yml` yang ada sudah menetapkan healthcheck untuk `postgres`
(`pg_isready`), `valkey` (`valkey-cli ping`), dan `minio` (`mc ready local`). Endpoint
aplikasi di atas melengkapi sisi aplikasi, bukan menggantikannya.

---

## 8. Graceful Shutdown

```mermaid
sequenceDiagram
    autonumber
    participant O as Orchestrator
    participant A as api-server
    participant H as Request berjalan
    participant DB as PostgreSQL
    participant K as Valkey

    O->>A: SIGTERM
    A->>A: tandai readiness = false
    Note over A: Load balancer berhenti mengirim<br/>request baru (setelah probe berikutnya)
    A->>H: tunggu request aktif selesai (batas waktu)
    H-->>A: selesai
    A->>A: hentikan worker: berhenti mengambil job baru
    A->>K: ACK job yang sedang diproses
    A->>DB: tutup pool koneksi
    A->>O: exit 0

    alt batas waktu terlampaui
        A->>O: exit non-zero
    end
```

Aturan yang mengikat:

1. **Readiness dimatikan lebih dulu**, lalu tunggu, baru berhenti menerima koneksi baru.
2. **Batas waktu total** (mis. 30 detik) lebih kecil dari `terminationGracePeriodSeconds`
   orkestrator, agar proses tidak di-`SIGKILL`.
3. **Worker menyelesaikan job yang sedang dipegang** sebelum keluar; job yang belum
   diambil tetap di queue untuk replika lain.
4. **Job yang gagal di tengah** harus dikembalikan ke queue (atau dibiarkan
   ter-*visibility timeout*), bukan hilang.

Di Axum 0.8, `axum::serve(...).with_graceful_shutdown(signal)` menyediakan mekanisme
ini. Karena entrypoint memakai `dioxus::serve`, jalur alternatif
(`serve_dioxus_application` + `TcpListener` manual) mungkin diperlukan untuk kontrol
penuh atas shutdown. Ini keputusan implementasi yang harus diverifikasi saat menulis
`main.rs`, bukan sesuatu yang diasumsikan sekarang.

---

## 9. Migration

| Aspek | Keputusan |
| --- | --- |
| Kapan dijalankan | Langkah rilis terpisah, **sebelum** replika baru menerima trafik. |
| Oleh siapa | Satu proses, bukan setiap replika. |
| Alat | `sqlx::migrate!` (embedded) atau CLI `sqlx migrate run`. |
| Sifat | Append-only; migration yang sudah dijalankan tidak diedit. |
| Rollback | Migration **baru** yang membalikkan; bukan menghapus riwayat. |
| Zero-downtime | Perubahan aditif dulu (kolom nullable, tabel baru), lalu backfill, lalu pisahkan penghapusan ke rilis berikutnya. |

**Mengapa bukan otomatis saat startup.** Dengan dua replika yang start bersamaan,
keduanya akan mencoba migrasi secara bersamaan. Sebagian besar kasus menghasilkan
kegagalan, sebagian menghasilkan state tidak terduga. Menjalankannya sebagai langkah
eksplisit menghilangkan seluruh kelas masalah ini.

---

## 10. Rollback

| Skenario | Tindakan |
| --- | --- |
| Aplikasi baru gagal health check | Hentikan rollout; replika lama tetap melayani. |
| Bug fungsional setelah rilis | Deploy ulang tag image sebelumnya (artefak immutable). |
| Migration bermasalah | Migration pembalik baru; **jangan** menghapus riwayat. |
| Migration merusak data | Restore dari backup + migration perbaikan; dokumentasikan di postmortem. |

**Prasyarat rollback yang harus dipenuhi sejak awal:**

1. Image diberi tag versi yang immutable (bukan `latest`).
2. Migration bersifat *backward compatible* minimal satu rilis (aplikasi versi lama
   masih dapat berjalan dengan skema baru).
3. Backup otomatis sebelum migration destruktif.

Poin 2 sering terlewat dan merupakan penyebab utama rollback gagal: kode lama
membaca kolom yang sudah dihapus.

---

## 11. Scaling Path

```mermaid
flowchart LR
    S1["Tahap 1<br/>2 replika api-server<br/>1 Postgres primary"] --> S2["Tahap 2<br/>N replika (stateless)<br/>read replica untuk query berat"]
    S2 --> S3["Tahap 3<br/>worker dipisah<br/>(job queue tersendiri)"]
    S3 --> S4["Tahap 4<br/>pisahkan modul dengan<br/>batas pakai tertinggi"]
```

| Tahap | Pemicu | Perubahan | Perlu ubah arsitektur? |
| --- | --- | --- | --- |
| 1 | Baseline | 2 replika | Tidak |
| 2 | CPU/latensi naik | Tambah replika; read replica | Tidak (stateless) |
| 3 | Worker bersaing dengan request | Ekstrak worker | Tidak (sudah lewat port) |
| 4 | Satu modul butuh skala sangat berbeda | Ekstrak modul | Ya — butuh ADR baru |

**Mengapa replika horizontal mudah di sini.** `api-server` tidak menyimpan state di
memori proses: session di cookie/token, cache di Valkey, media di object storage, data
di PostgreSQL. Satu-satunya state lokal adalah cache yang tidak otoritatif dan dapat
dibangun ulang.

Hal yang **tidak** boleh menjadi state proses: rate-limit counter (pakai Valkey),
jadwal job (pakai queue), dan upload multipart yang di-buffer di memori.

---

## 12. Pipeline Rilis (ringkas)

```mermaid
flowchart LR
    PR["Pull request"] --> QG["Quality gate<br/>fmt · clippy · test"]
    QG --> BLD["Build image<br/>(tag commit SHA)"]
    BLD --> SCAN["Scan<br/>cargo-deny · image scan"]
    SCAN --> STG["Deploy staging"]
    STG --> SMK["Smoke + integration test"]
    SMK --> MIG["Jalankan migration<br/>(langkah terpisah)"]
    MIG --> PRD["Rolling deploy production"]
    PRD --> VER["Verifikasi health + metrik"]
    VER -->|gagal| RB["Rollback ke tag sebelumnya"]
```

Detail perintah dan matrix runner ada di `docs/10-devops/ci-cd.md`. Di sini hanya
ditetapkan **bentuk** pipeline dan gerbang yang tidak boleh dilewati.

Catatan runner sesuai `docs/00-discovery/01-repository-audit.md`:
`ubuntu-latest` untuk API/database, `windows-latest` untuk verifikasi build GNU +
`rust-lld`, dan `macos-14` untuk validasi iOS yang ditunda (D-05).

---

## 13. Contoh Konkret

**Probe pada manifest (bentuk yang dituju):**

```yaml
# infra/deployment/... — RENCANA, belum ada di disk.
livenessProbe:
  httpGet: { path: /api/v1/health/live, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:
  httpGet: { path: /api/v1/health/ready, port: 8080 }
  periodSeconds: 5
  failureThreshold: 2
  # Readiness harus lebih toleran saat start: aplikasi perlu waktu
  # membuka pool dan memeriksa skema.
  initialDelaySeconds: 5
terminationGracePeriodSeconds: 40   # > batas shutdown aplikasi (30s)
```

**Pemeriksaan kesiapan skema:**

```rust
// apps/api-server/src/routes/v1/health.rs — RENCANA
pub async fn ready(State(state): State<AppState>) -> impl IntoResponse {
    // 1) database dapat di-query
    // 2) versi migrasi yang terpasang == yang diharapkan
    // Gagal salah satu → 503, bukan 200 dengan detail internal.
    match state.readiness().await {
        Ok(()) => StatusCode::OK,
        Err(_) => StatusCode::SERVICE_UNAVAILABLE,
    }
}
```

Perhatikan: response `503` **tidak** memuat pesan error internal. Detailnya masuk log
terstruktur, bukan ke body HTTP.

---

## 14. Dependency

| Komponen | Versi | Peran |
| --- | --- | --- |
| Docker Engine + Compose | Compose v5 (terpasang) | Development dan build. |
| Rust (build image) | ≥ 1.94.0 (MSRV), referensi 1.100 | Kompilasi. |
| `dioxus-cli` | `=0.7.10` | Build aset wasm. |
| `postgres:17-alpine` | 17 | Dev database. |
| `valkey/valkey:8-alpine` | 8 | Dev cache/queue. |
| `minio/minio` | latest | Dev object storage. |
| `axllent/mailpit` | latest | Dev SMTP sink. |
| Reverse proxy | nginx / setara | TLS, cache aset. |

---

## 15. Security Consideration

| Area | Risiko | Mitigasi |
| --- | --- | --- |
| Image | Container root dapat dieskalasi | User non-root UID 10001, read-only rootfs. |
| Image | Base image besar = attack surface lebar | Runtime `debian:bookworm-slim`, hanya `ca-certificates`. |
| Secret | Masuk layer image | Secret hanya dari environment/secret manager; `.dockerignore` mengecualikan `.env`. |
| Jaringan | DB dapat diakses dari internet | DB di private network; tidak diekspos publik. |
| TLS | Trafik terenkripsi tidak konsisten | Terminasi TLS di LB/edge; redirect HTTP→HTTPS; HSTS. |
| Cookie | Cookie terkirim tanpa TLS | `AUTH_COOKIE_SECURE=true` di staging/produksi; startup gagal bila `false` pada `APP_ENV=production`. |
| Health | Probe membocorkan info internal | `/health/ready` hanya status, tanpa detail; `/metrics` dibatasi. |
| Permissions | Dokumen deployment lebih permisif dari praktik | Default deny; setiap pengecualian dicatat. |
| Supply chain | Dependency berbahaya | `cargo-deny` + image scan di pipeline. |
| Storage | Objek media publik tanpa kontrol | Bucket privat, presigned URL ber-TTL. |
| Backup | Kehilangan data | Backup otomatis terjadwal + uji restore, bukan sekadar menyimpan backup. |

**Catatan akses `/metrics`.** Endpoint ini harus berada di internal network atau
memerlukan autentikasi. Mengeksposnya ke internet membocorkan pola trafik dan dapat
membantu penyerang mengukur dampak serangan.

---

## 16. Acceptance Criteria

- [ ] `Dockerfile` mereproduksi build image dari nol pada runner bersih.
- [ ] Image berjalan sebagai non-root (dibuktikan `id` di dalam container).
- [ ] Tidak ada secret yang tertanam di layer image (`docker history` bersih).
- [ ] Container start tanpa koneksi DB tetap berjalan, tetapi `/api/v1/health/ready`
      mengembalikan `503`.
- [ ] Aplikasi menolak start bila `APP_ENV=production` dan secret masih placeholder.
- [ ] SIGTERM menyebabkan exit `0` tanpa memutus request yang sedang berjalan.
- [ ] Readiness `503` sebelum migration dijalankan; `200` sesudahnya.
- [ ] Migration dijalankan sebagai langkah terpisah, **tidak** otomatis di startup.
- [ ] Rollback ke tag image sebelumnya berhasil tanpa perubahan skema manual.
- [ ] Dua replika dapat berjalan bersamaan tanpa konflik pada startup.
- [ ] Backup tertjadwal ada dan prosedur restore pernah diuji, bukan hanya diasumsikan.
- [ ] Tidak ada port database yang terekspos ke internet di konfigurasi produksi.

---

## 17. Referensi

**Internal**

- `docker-compose.yml` (infra dev yang sudah ada)
- `infra/docker/postgres-init/01-create-test-db.sql`
- `.env.example` (kontrak variabel environment)
- `.cargo/config.toml`, `rust-toolchain.toml`
- `docs/00-discovery/01-repository-audit.md` — F-04, F-05, F-07, D-02, D-05, D-06
- `docs/02-architecture/system-architecture.md` §5–§7
- `docs/02-architecture/technology-stack.md`
- `docs/adr/0003-axum-backend.md`
- `docs/10-devops/*` (akan ditulis)

**Eksternal**

- Axum 0.8.9 — `axum::serve` & `with_graceful_shutdown`:
  <https://docs.rs/axum/0.8.9/axum/fn.serve.html>
- Dioxus 0.7 — fullstack & custom axum server:
  <https://dioxuslabs.com/learn/0.7/llms-full.txt>
- PostgreSQL 17: <https://www.postgresql.org/docs/17/>
- Valkey: <https://valkey.io/>
- Docker multi-stage build: <https://docs.docker.com/build/building/multi-stage/>
- Kubernetes probe semantics: <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>

> **Catatan verifikasi.** `dioxus::serve` dan `dioxus::server::router` terverifikasi
> pada dokumentasi Dioxus 0.7. Perakitan `with_graceful_shutdown` bersama
> `serve_dioxus_application` **belum** diverifikasi sampai contoh nyata dikompilasi;
> ini dicatat sebagai ketidakpastian yang harus diselesaikan saat implementasi
> `main.rs`, bukan diasumsikan berhasil.
