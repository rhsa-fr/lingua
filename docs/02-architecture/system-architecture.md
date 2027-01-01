# Arsitektur Sistem — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/system-architecture.md` |
| Versi | 1.1 (revisi frontend web, 2027-01-01) |
| Tanggal | 2026-12-07 (Asia/Jakarta); direvisi 2027-01-01 |
| Status | **Sebagian terimplementasi** — backend Axum + web Next.js berjalan |
| Keputusan terkait | D-03, D-04 (audit), ADR-0001, ADR-0002, ADR-0003 |
| Pembaca | Backend engineer, frontend engineer, reviewer arsitektur, AI agent |

> **Pernyataan status & revisi (2027-01-01).** Repository kini memiliki workspace Rust
> (`apps/api-server`, `crates/*`) dan frontend web learner Next.js 16.5.3 (`apps/web`).
> Sejak [ADR-0002](../adr/0002-nextjs-web-frontend.md), frontend web learner **bukan**
> lagi Dioxus SSR: `apps/web` berjalan sebagai proses Node.js terpisah dan memanggil
> REST `/api/v1` lewat HTTP + CORS. Backend Axum tetap satu-satunya server API/proses
> Rust produksi. Uraian tentang Dioxus SSR untuk web learner di dokumen ini dibaca
> sebagai baseline historis atau rencana admin/mobile; kontrak `/api/v1` (D-04) tetap
> berlaku untuk semua klien.

---

## 1. Tujuan

Dokumen ini menetapkan bentuk sistem Lingua secara menyeluruh sebelum penulisan kode
dimulai, dengan tujuan konkret:

1. **Mengunci gaya arsitektur** sebagai *modular monolith* dengan batas modul yang
   ditegakkan lewat arah dependency, bukan lewat pemisahan proses jaringan.
2. **Menetapkan satu proses runtime** untuk Dioxus SSR dan Axum REST API, sehingga
   cookie, session, CORS, dan observability tidak perlu dijembatani antar proses
   (keputusan **D-03**).
3. **Menetapkan REST `/api/v1` sebagai satu-satunya kontrak publik** yang dipakai
   web, admin, dan mobile (keputusan **D-04**), sehingga tidak ada klien yang
   bergantung pada mekanisme internal SSR.
4. **Menjelaskan aliran data** dari permintaan HTTP sampai persistensi dan kembali,
   termasuk titik-titik di mana invariant domain ditegakkan.
5. **Menjadi rujukan tunggal** ketika dua dokumen lain tampak bertentangan; bila
   terjadi konflik, dokumen ini dan ADR yang dirujuknya yang menang.

---

## 2. Ruang Lingkup

**Termasuk dalam dokumen ini:**

- Gaya arsitektur (layered + modular monolith) dan aturan arah dependency.
- Peta komponen runtime: reverse proxy, satu proses `api-server`, application layer,
  domain modules, infrastructure adapters, PostgreSQL, Redis/Valkey, object storage,
  background worker.
- Alur data untuk tiga jalur utama: SSR halaman web, REST API, dan pekerjaan latar.
- Batas modul (bounded context) dan aturan komunikasi antar modul.
- Cross-cutting concern: konfigurasi, observability, error, transaksi.
- Security consideration tingkat arsitektur.

**Tidak termasuk** (dibahas di dokumen lain):

| Topik | Dokumen |
| --- | --- |
| Skema tabel, index, migrasi | `docs/03-database/*` |
| Konvensi HTTP, bentuk error, OpenAPI | `docs/04-backend/api-conventions.md` |
| Routing frontend, hydration, komponen | `docs/05-frontend/*` |
| Navigasi mobile, offline queue, secure storage | `docs/06-mobile/*` |
| Algoritma scoring, XP, SRS | `docs/07-learning-engine/*` |
| Threat model detail, permission matrix | `docs/08-security/*` |
| Topologi deploy, container, rollback | `docs/02-architecture/deployment-architecture.md` |

---

## 3. Prinsip Arsitektur

Prinsip berikut bersifat **normatif**. Pelanggaran terhadapnya adalah temuan review,
bukan preferensi gaya.

| # | Prinsip | Konsekuensi praktis |
| --- | --- | --- |
| P-1 | **Rust-first, satu bahasa** | Server, web, admin, dan mobile memakai Rust. JavaScript hanya untuk interop yang didokumentasikan. |
| P-2 | **Server-authoritative** | Klien tidak pernah menjadi sumber kebenaran untuk XP, streak, progress, atau permission. Klien mengirim *event*, server yang memutuskan. |
| P-3 | **Modular monolith** | Satu binary deploy; batas modul ditegakkan lewat crate & trait, bukan lewat HTTP internal. |
| P-4 | **Dependency mengarah ke dalam** | Presentation → Application → Domain. Infrastructure mengimplementasikan port milik Application. Tidak boleh ada siklus. |
| P-5 | **Domain bebas framework** | `crates/domain` tidak boleh bergantung pada `dioxus`, `axum`, `sqlx`, atau `tokio`. |
| P-6 | **Satu kontrak publik** | REST `/api/v1` untuk semua klien. Server Function bukan kontrak eksternal. |
| P-7 | **Explicit over implicit** | Konfigurasi dari env, tipe kuat, error bertipe, transaksi eksplisit. |
| P-8 | **Documentation-first** | Perubahan arsitektur wajib disertai ADR baru. |

**Rasional P-4/P-5.** Inti alasan memisahkan `domain` bukan estetika, melainkan
*testability* dan *umur pakai*. Aturan bisnis (mis. "streak hanya bertambah sekali per
hari kalender UTC") harus dapat diuji sebagai fungsi murni tanpa menyalakan PostgreSQL,
tanpa runtime Tokio, dan tanpa browser. Ketika `domain` bergantung pada framework,
aturan itu hanya bisa diuji lewat integrasi penuh — mahal, lambat, dan rapuh. Karena
itu larangan dependency pada P-5 ditegakkan oleh CI (lihat §11).

---

## 4. Gaya Arsitektur

Lingua memakai **layered architecture di dalam satu modular monolith**. "Layered"
menjawab *siapa boleh memanggil siapa*; "modular" menjawab *apa yang boleh tahu apa*.

### 4.1 Empat lapisan

| Lapisan | Crate | Tanggung jawab | Boleh bergantung pada |
| --- | --- | --- | --- |
| **Presentation** | `apps/*`, `crates/design-system`, `crates/localization`, `crates/api-contracts`, `crates/api-client` | HTTP handler, RSX, form, state UI. Menerjemahkan input eksternal menjadi panggilan use case. | Application, Domain, api-contracts |
| **Application** | `crates/application` | Use case, orkestrasi lintas agregat, transaksi, definisi **port** (trait). | Domain |
| **Domain** | `crates/domain` (+ `learning-engine`, `spaced-repetition`, `authorization`) | Entity, value object, invariant, aturan bisnis murni. | Hanya `std` + crate murni (mis. `uuid`, `time`, `thiserror`) |
| **Infrastructure** | `crates/infrastructure`, `crates/database`, `crates/media`, `crates/notifications`, `crates/authentication` | Implementasi port: SQLx, S3, Redis, SMTP, speech. | Application (untuk trait), Domain |

Arah panah **selalu** menuju ke dalam: Presentation → Application → Domain. Infrastructure
berada di sisi luar, tetapi ketergantungannya pada Application bersifat *inbound*
(mengimplementasikan trait), bukan pemanggilan balik. Application **tidak** mengetahui
tipe konkret `PgPool`, `S3Client`, atau `RedisConnection`; ia hanya mengenal trait.

### 4.2 Diagram lapisan

```mermaid
flowchart TB
    subgraph PRES["Presentation Layer"]
        WEB["apps/web<br/>Dioxus Web + SSR"]
        ADMIN["apps/admin<br/>Dioxus Web"]
        MOBILE["apps/mobile<br/>Dioxus Mobile Android"]
        APISRV["apps/api-server<br/>Axum router + Dioxus SSR host"]
        DS["crates/design-system"]
        LOC["crates/localization"]
        CONTRACTS["crates/api-contracts<br/>DTO + OpenAPI"]
        APICLIENT["crates/api-client<br/>HTTP client"]
    end

    subgraph APP["Application Layer"]
        UC["Use cases<br/>AuthService, EnrollmentService,<br/>LessonService, ReviewService"]
        PORTS["Ports / traits<br/>UserRepository, LessonRepository,<br/>MediaStorage, CachePort, Clock"]
    end

    subgraph DOM["Domain Layer — tanpa framework, tanpa DB"]
        DIDENT["identity"]
        DCAT["catalog"]
        DLEARN["learning"]
        DVOCAB["vocabulary"]
        DSRS["spaced-repetition"]
        DGAME["gamification"]
        DCONTENT["content"]
        DNOTIF["notification"]
    end

    subgraph INFRA["Infrastructure Layer — implementasi port"]
        SQLXREPO["SQLx repositories"]
        S3ADAPT["S3 object storage adapter"]
        CACHEADAPT["Valkey cache + queue adapter"]
        MAILADAPT["SMTP email adapter"]
        SPEECHADAPT["Speech provider adapter"]
        AUTHIMPL["Argon2id hasher, JWT codec"]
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

    APISRV --> UC
    UC --> PORTS
    UC --> DIDENT
    UC --> DCAT
    UC --> DLEARN
    UC --> DVOCAB
    UC --> DSRS
    UC --> DGAME
    UC --> DCONTENT
    UC --> DNOTIF

    INFRA -.->|mengimplementasikan| PORTS
    SQLXREPO --> DIDENT
    SQLXREPO --> DCAT
    SQLXREPO --> DLEARN
```

Garis putus-putus menandakan *realisasi trait*: Infrastructure **mengimplementasikan**
port yang dideklarasikan Application. Arah kompilasi tetap Infrastructure → Application.

### 4.3 Mengapa bukan microservices

Ini keputusan sadar, bukan keterbatasan. Alasan yang mengikat:

1. **Tidak ada kebutuhan skala diferensial.** Beban baca (katalog lesson) dan beban
   tulis (submit attempt) tumbuh bersama; memisahkannya tidak menghasilkan keuntungan
   operasional yang sepadan dengan biaya distribusi.
2. **Transaksi lintas agregat itu nyata.** Menyelesaikan lesson menyentuh
   `lesson_attempts`, `user_learning_progress`, `xp_transactions`, dan `user_streaks`
   dalam **satu** invariant "atomik". Memecah ini menjadi saga menukar kebenaran
   data dengan kompleksitas kompensasi.
3. **Satu tim kecil.** Overhead observability terdistribusi (trace propagasi, service
   discovery, network policy) tidak sebanding dengan manfaatnya pada fase ini.
4. **Batas modul tetap ada.** Modular monolith bukan kode spaghetti dengan label baru:
   batas ditegakkan lewat crate Rust yang terpisah dan aturan dependency di CI. Bila
   suatu saat benar-benar perlu dipecah, batas yang sudah bersih membuat ekstraksi
   menjadi mekanis — bukan proyek ulang.

Aturan praktis: **modul tidak boleh memanggil tabel milik modul lain secara langsung.**
Akses lintas modul harus lewat API publik crate atau lewat port yang dideklarasikan
pemilik data.

---

## 5. Peta Komponen Runtime

### 5.1 Topologi proses

Satu binary `api-server` menjalankan **satu** `axum::serve`. Tidak ada proses kedua
untuk SSR. Router Dioxus dan router API digabung sebelum `serve` dipanggil.

```mermaid
flowchart LR
    subgraph CLIENT["Klien"]
        BROWSER["Browser<br/>web + admin"]
        ANDROID["Aplikasi Android"]
    end

    subgraph EDGE["Edge"]
        PROXY["Reverse proxy<br/>TLS termination<br/>static asset cache"]
    end

    subgraph PROC["Satu proses: lingua-api-server"]
        ROUTER["Axum Router"]

        subgraph DIOXUS["Dioxus 0.7.10"]
            SSR["SSR renderer<br/>fallback route"]
            ASSETS["Asset handler<br/>/assets/*"]
            SF["Server Functions<br/>internal web only"]
        end

        subgraph API["REST API"]
            V1["/api/v1/*"]
            MW["Middleware<br/>request id, tracing,<br/>auth, rate limit, CORS"]
        end

        subgraph CORE["Application + Domain"]
            UCS["Use cases"]
            DOMS["Domain modules"]
        end

        subgraph ADAPT["Infrastructure adapters"]
            REPO["SQLx repositories"]
            OBJ["S3 adapter"]
            KV["Valkey adapter"]
            MAIL["SMTP adapter"]
        end

        WORKER["Background worker<br/>tokio task / consumer"]
    end

    subgraph DATA["Stateful services"]
        PG[("PostgreSQL 17")]
        VALKEY[("Valkey 8<br/>cache + queue")]
        MINIO[("S3-compatible<br/>object storage")]
        SMTP[("SMTP relay")]
    end

    BROWSER -->|HTTPS| PROXY
    ANDROID -->|HTTPS JSON| PROXY
    PROXY --> ROUTER

    ROUTER --> SSR
    ROUTER --> ASSETS
    ROUTER --> SF
    ROUTER --> MW
    MW --> V1
    V1 --> UCS
    SF --> UCS
    SSR --> UCS
    UCS --> DOMS

    UCS -.->|via port| REPO
    UCS -.->|via port| OBJ
    UCS -.->|via port| KV
    UCS -.->|via port| MAIL

    REPO --> PG
    OBJ --> MINIO
    KV --> VALKEY
    MAIL --> SMTP
    WORKER --> VALKEY
    WORKER --> REPO
```

### 5.2 Tanggung jawab komponen

| Komponen | Tanggung jawab | Batasan |
| --- | --- | --- |
| **Reverse proxy** | Terminasi TLS, kompresi, cache aset statis, header keamanan, rate limit kasar per-IP. | Tidak melakukan otorisasi aplikasi. |
| **Axum Router** | Satu titik masuk HTTP. Menggabungkan route Dioxus dan `/api/v1`, memasang middleware global. | Tidak memuat aturan bisnis. |
| **Dioxus SSR renderer** | Merender HTML awal untuk web & admin (SEO, first paint), lalu hydrate di klien. | Hanya untuk `apps/web` dan `apps/admin`. Tidak melayani mobile. |
| **Server Functions** | Jembatan internal web↔server untuk kebutuhan SSR (mis. data awal halaman). | **Bukan** kontrak mobile. Lihat §6. |
| **REST `/api/v1`** | Kontrak publik tunggal: JSON, versioned, OpenAPI. | Semua klien wajib lewat sini. |
| **Middleware** | Request ID, tracing span, ekstraksi identitas, otorisasi kasar, rate limit, CORS, body limit. | Otorisasi *halus* (ownership) dilakukan di use case. |
| **Application (use case)** | Orkestrasi, transaksi, pemanggilan port, penerjemahan error domain → error aplikasi. | Tidak menyentuh HTTP maupun SQL. |
| **Domain modules** | Invariant, aturan bisnis, perhitungan murni (score, XP, jadwal review). | Tanpa I/O, tanpa framework. |
| **Infrastructure adapters** | Implementasi konkret port: query SQLx, presign S3, publish job. | Tidak memuat aturan bisnis; hanya pemetaan data. |
| **Background worker** | Job asinkron: email, pemrosesan media, pembuatan snapshot leaderboard, pembersihan token kedaluwarsa. | Berjalan di proses yang sama; bukan service terpisah. |
| **PostgreSQL 17** | Sumber kebenaran transaksional. | Hanya diakses lewat repository. |
| **Valkey 8** | Cache, rate-limit counter, session denylist, job queue. | Data di sini **tidak pernah** otoritatif; selalu bisa dibangun ulang. |
| **Object storage** | Media statis: audio, gambar, lampiran. | Akses lewat presigned URL; bukan pipe streaming aplikasi. |

**Catatan konsistensi.** `docker-compose.yml` yang sudah ada menetapkan
`postgres:17-alpine`, `valkey/valkey:8-alpine`, `minio`, dan `mailpit`, dengan network
`lingua_net` dan healthcheck untuk masing-masing. Dokumen ini mengikuti konfigurasi
tersebut, bukan mengusulkan yang berbeda.

---

## 6. Satu Proses: Integrasi Dioxus SSR dengan Axum

Ini adalah keputusan arsitektural paling berkonsekuensi di Lingua (**D-03**), sehingga
dijelaskan secara eksplisit.

### 6.1 Pola yang dipakai

Dioxus 0.7 menyediakan entrypoint `dioxus::serve` yang mengembalikan
`axum::Router`. Router tersebut dapat dikustomisasi — menambah route, layer, dan
middleware — sebelum dikembalikan. Pola inilah yang dipakai:

```rust
// apps/api-server/src/main.rs — RENCANA, bukan kode yang sudah ada.
use dioxus::prelude::*;

fn main() {
    // Klien: launch biasa (dipakai untuk build wasm / hydration).
    #[cfg(not(feature = "server"))]
    dioxus::launch(App);

    // Server: satu router Axum yang memuat SSR Dioxus + API kita.
    #[cfg(feature = "server")]
    dioxus::serve(|| async move {
        let router = dioxus::server::router(App);

        // Route API ditambahkan ke router yang sama.
        let router = router.nest("/api/v1", crate::routes::api_router());

        // Middleware global (request id, tracing, CORS, rate limit).
        let router = router.layer(crate::middleware::stack());

        Ok(router)
    });
}
```

Hal yang perlu ditegaskan tentang pola ini:

- `dioxus::server::router(App)`: Dioxus mendaftarkan handler SSR-nya sebagai
  **fallback**, bukan sebagai route eksplisit. Karena itu route yang kita daftarkan
  sendiri (termasuk `/api/v1/*`) **menang** atas fallback SSR untuk path yang cocok.
  Halaman web dirender SSR hanya ketika tidak ada route API yang cocok.
- `dioxus::serve` tetap menyediakan hot-reload saat pengembangan, logging, dan
  devtools. Kita tidak kehilangan fitur development dengan memilih entrypoint ini.
- Middleware yang dipasang dengan `.layer()` berlaku pada **seluruh** router, sehingga
  request API dan request halaman melewati request-id dan tracing yang sama.

### 6.2 Mengapa `dioxus::serve` dan bukan server Axum terpisah

| Aspek | Satu proses (`dioxus::serve`) | Dua proses |
| --- | --- | --- |
| Cookie & session | Satu domain, satu set cookie, tanpa penjembatan | Perlu SSO internal / token forwarding |
| CORS | Tidak perlu untuk jalur web | Perlu konfigurasi CORS internal |
| Observability | Satu trace, satu set span | Perlu propagasi konteks antar proses |
| Deploy | Satu container, satu healthcheck | Dua container, dua healthcheck, service discovery |
| Konsumsi memori | Satu proses berbagi pool koneksi & cache | Pool koneksi terduplikasi |
| Kegagalan | Satu titik gagal | Dua titik gagal + mode degradasi parsial |

Alternatif dengan kontrol penuh atas bind address **juga tersedia** di Dioxus 0.7, yaitu
membangun `axum::Router` sendiri lalu memanggil `serve_dioxus_application`, kemudian
mengikat listener secara manual. Pola itu relevant bila nanti kita butuh
`with_graceful_shutdown` tingkat lanjut atau bind ganda. Untuk baseline, `dioxus::serve`
lebih sederhana dan tetap satu proses. Kedua pendekatan tidak mengubah batas modul;
yang berubah hanya boilerplate entrypoint.

### 6.3 Server Functions: batas tegas

Dioxus Server Functions adalah RPC yang dihasilkan otomatis dari fungsi Rust
beranotasi. Meskipun menarik, ia **tidak** dijadikan kontrak publik.

| Boleh | Tidak boleh |
| --- | --- |
| Dipakai `apps/web`/`apps/admin` untuk data awal SSR yang spesifik ke halaman. | Dipakai `apps/mobile` sebagai jalur integrasi. |
| Mengembalikan tipe internal web yang tidak stabil. | Menjadi satu-satunya cara mengakses operasi bisnis. |
| Memanggil use case yang sama dengan REST. | Memuat aturan bisnis yang tidak ada di REST. |

**Aturan operasional:** setiap kemampuan bisnis **wajib** punya endpoint REST
`/api/v1`. Server Function, bila ada, hanya boleh menjadi *pembungkus tipis* di atas
use case yang sama — tidak boleh menjadi satu-satunya akses. Konsekuensinya, mobile
tidak pernah bergantung pada mekanisme yang berubah antar versi Dioxus.

Alasan mobile tidak boleh memakai Server Functions: implementasinya terikat pada
konvensi internal Dioxus (registrasi endpoint, tipe serialisasi, dan perilaku proxy
development). Itu adalah detail implementasi framework, bukan kontrak yang kita
kendalikan. Menjadikannya kontrak berarti kenaikan versi Dioxus berpotensi memutus
aplikasi mobile yang sudah beredar — risiko yang tidak dapat diterima untuk klien yang
diperbarui lewat app store.

---

## 7. Alur Data

### 7.1 Alur A — Halaman web (SSR + hydration)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant P as Reverse proxy
    participant A as Axum router (proses tunggal)
    participant S as Dioxus SSR
    participant U as Use case
    participant R as Repository (SQLx)
    participant DB as PostgreSQL

    B->>P: GET /courses (HTTPS)
    P->>A: GET /courses
    A->>A: middleware: request id + tracing span
    A->>S: fallback handler (tidak ada route /api/v1 cocok)
    S->>U: panggil use case untuk data halaman
    U->>R: list courses
    R->>DB: SELECT ... WHERE deleted_at IS NULL
    DB-->>R: rows
    R-->>U: Vec<CourseSummary>
    U-->>S: hasil
    S-->>A: HTML ter-render + state ter-serialisasi
    A-->>P: 200 OK text/html
    P-->>B: HTML + asset
    Note over B,A: Hydration: klien memakai state awal,<br/>interaksi berikutnya lewat /api/v1
    B->>A: GET /api/v1/courses?page=2 (JSON)
    A-->>B: 200 OK application/json
```

Poin penting: SSR hanya dipakai untuk **render awal**. Setelah hydrate, semua interaksi
dinamis memakai REST `/api/v1`. Ini mencegah dua sumber kebenaran untuk data yang sama.

### 7.2 Alur B — REST API untuk mobile

```mermaid
sequenceDiagram
    autonumber
    participant M as Aplikasi Android
    participant A as Axum /api/v1
    participant MW as Middleware auth
    participant U as Use case
    participant D as Domain
    participant R as Repository
    participant DB as PostgreSQL
    participant K as Valkey

    M->>A: POST /api/v1/lessons/{lesson_id}/attempts
    Note right of M: Header: Authorization bearer<br/>Body: event_id (idempotent)
    A->>MW: ekstrak & validasi token
    MW->>K: cek denylist / rate limit
    K-->>MW: ok
    MW->>U: SubmitLessonAttempt(id, payload)
    U->>DB: BEGIN
    U->>D: validasi invariant (attempt belum final,<br/>lesson milik user, scoring)
    D-->>U: LessonScore (valid)
    U->>R: simpan attempt + XP + streak
    R->>DB: INSERT/UPDATE dalam transaksi
    U->>DB: COMMIT
    U->>K: publish job (leaderboard refresh) setelah commit
    U-->>A: AttemptResult
    A-->>M: 201 Created + JSON
```

Aturan yang ditegakkan alur ini:

1. **Idempotency.** Klien mengirim `event_id`. Retry jaringan tidak menggandakan XP.
2. **Transaksi.** Perubahan XP, streak, dan progress terjadi dalam satu transaksi.
3. **Job setelah commit.** Pekerjaan latar dipublikasikan **setelah** COMMIT, agar
   job tidak pernah melihat state yang belum ada atau yang dibatalkan.
4. **Tanpa jaringan di dalam transaksi.** Provider eksternal (mis. speech scoring)
   tidak dipanggil saat transaksi terbuka.

### 7.3 Alur C — Pekerjaan latar

```mermaid
sequenceDiagram
    autonumber
    participant U as Use case
    participant K as Valkey (queue)
    participant W as Background worker
    participant SM as SMTP
    participant DB as PostgreSQL

    U->>K: enqueue EmailJob (setelah commit)
    loop polling / blocking pop
        W->>K: ambil job
        K-->>W: job payload
        W->>W: validasi skema + attempt counter
        alt email
            W->>SM: kirim
            SM-->>W: ok / transient error
        else pemrosesan media
            W->>DB: update status media_asset
        end
        alt sukses
            W->>K: ACK
        else gagal sementara
            W->>K: requeue dengan backoff
        else gagal permanen (batas attempt)
            W->>DB: catat dead-letter / status failed
        end
    end
```

Worker berjalan sebagai task Tokio di proses yang sama. Ini cukup untuk beban fase ini
dan menghindari deploy unit kedua. Bila nanti perlu diskalakan terpisah, batasnya sudah
jelas: worker hanya berbicara dengan port, bukan dengan handler HTTP.

---

## 8. Batas Modul

### 8.1 Daftar modul dan kepemilikan data

| Modul | Crate | Data yang dimiliki | Tidak boleh diakses langsung oleh |
| --- | --- | --- | --- |
| Identity | `domain/identity` | user, profile, session, role, permission | catalog, learning |
| Catalog | `domain/catalog` | language, course, unit, lesson (metadata) | learning *(kecuali lewat query publik)* |
| Content | `domain/content` | lesson version, block, exercise, review workflow | catalog |
| Learning | `domain/learning` | enrollment, attempt, scoring, progress | gamification |
| Vocabulary | `domain/vocabulary` | entri kosakata user, koleksi | learning |
| Review | `spaced-repetition` | kartu, jadwal, riwayat review | learning |
| Gamification | `domain/gamification` | XP ledger, streak, achievement | learning *(learning meminta lewat port)* |
| Notification | `domain/notification` | notifikasi, preferensi, device token | modul lain |

### 8.2 Aturan komunikasi antar modul

```mermaid
flowchart LR
    subgraph RULE["Aturan yang diizinkan"]
        L1["learning"] -->|"port: XpAwarder"| G1["gamification"]
        L2["learning"] -->|"port: ProgressReader"| L2b["learning (internal)"]
        C1["content"] -->|"query publik"| CAT["catalog"]
    end
    subgraph FORBID["Dilarang"]
        X1["learning"] -.->|"SELECT langsung ke<br/>tabel gamification"| X2["✗"]
        X3["catalog"] -.->|"bergantung pada dioxus"| X4["✗"]
    end
```

Tiga aturan yang mengikat:

1. **Satu penulis per tabel.** Hanya modul pemilik yang boleh `INSERT`/`UPDATE`.
   Modul lain membaca lewat method query yang diekspos, atau lewat port.
2. **Ketergantungan searah.** Bila dua modul tampak saling butuh, tarik
   antarmukanya ke Application sebagai port dan biarkan Application mengoordinasikan.
   Siklus dependency antar crate adalah error build, bukan sekadar bau kode.
3. **Tidak ada join lintas modul di repository.** Join lintas tabel diperbolehkan
   hanya pada *read model* yang dideklarasikan eksplisit sebagai bagian Application
   (mis. query ringkasan dashboard), dan hasilnya bukan entity domain.

---

## 9. Cross-Cutting Concern

### 9.1 Konfigurasi

Seluruh konfigurasi berasal dari environment dan divalidasi saat boot. `.env.example`
adalah kontrak nama variabel. Aplikasi **menolak start** bila nilai kritis tidak valid
(secret < 32 byte, `AUTH_COOKIE_SECURE=false` pada `APP_ENV=production`). Konfigurasi
dimuat sekali menjadi tipe kuat, bukan dibaca ulang dari env di tengah request.

### 9.2 Observability

| Elemen | Implementasi | Aturan |
| --- | --- | --- |
| Structured logging | `tracing` + `tracing-subscriber` | JSON di staging/produksi (`LOG_FORMAT=json`), pretty di dev. |
| Request correlation | Header `x-request-id`, disimpan di span | Diteruskan ke response; dipakai di log error. |
| Metrics | `/metrics` (Prometheus) bila `METRICS_ENABLED=true` | Tidak mengekspos data pribadi. |
| Tracing terdistribusi | `OTEL_EXPORTER_OTLP_ENDPOINT` | Kosong = ekspor dimatikan. |

Aturan privasi log: token, password, cookie, dan PII **tidak boleh** masuk log. Ini
ditegakkan dengan tipe pembungkus yang tidak mengimplementasikan `Debug` reflektif
untuk secret.

### 9.3 Error

Satu tipe `ApiError` di boundary, dipetakan ke HTTP Problem Details
`{type, title, status, detail, errors?}`. Pemetaan dilakukan **satu kali** di
presentation. Domain memakai `thiserror` dengan error bertipe; `anyhow` hanya di `main`
dan setup. Stack trace, SQL, dan nama internal tidak pernah muncul di response
produksi.

### 9.4 Waktu

Semua waktu disimpan **UTC** (`TIMESTAMPTZ`). Konversi ke `Asia/Jakarta` atau timezone
user hanya terjadi di presentation. Perhitungan "hari kalender" untuk streak memakai
timezone user, tetapi batasnya dihitung di domain dengan parameter timezone eksplisit —
bukan membaca jam sistem secara implisit.

---

## 10. Diagram Ringkasan (C4 Level 1–2)

```mermaid
flowchart TB
    U1["Pengunjung"] --> LINGUA
    U2["Learner"] --> LINGUA
    U3["Content Editor / Reviewer"] --> LINGUA
    U4["Admin"] --> LINGUA

    subgraph LINGUA["Lingua Platform — satu binary"]
        APPS["Web · Admin · Mobile (Dioxus 0.7.10)"]
        API["REST /api/v1 (Axum 0.8.9)"]
        CORE["Application + Domain"]
        INFRA["Infrastructure adapters"]
        APPS --> API
        API --> CORE
        CORE --> INFRA
    end

    INFRA --> PG[("PostgreSQL 17")]
    INFRA --> VK[("Valkey 8")]
    INFRA --> S3[("S3-compatible")]
    INFRA --> SMTP[("SMTP")]
    INFRA -.optional.-> SPEECH["Speech scoring provider"]
```

---

## 11. Cara Memverifikasi Aturan Ini

Aturan arsitektur yang tidak diverifikasi akan terkikis. Verifikasi berikut harus
menjadi bagian CI saat workspace ada:

| Aturan | Cara verifikasi | Gagal berarti |
| --- | --- | --- |
| Domain bebas framework | `cargo tree -p lingua-domain` tidak memuat `dioxus`, `axum`, `sqlx`, `tokio` | Pelanggaran P-5 |
| Tidak ada siklus | `cargo metadata` + pemeriksaan graf / `cargo deny` | Pelanggaran P-4 |
| Route API hanya di `/api/v1` | Test integrasi memastikan setiap route diawali prefix | Kontrak P-6 bocor |
| Mobile tidak memakai Server Function | Review `Cargo.toml` `apps/mobile` (tidak ada feature `server`) | Pelanggaran D-04 |
| Lisensi & advisory | `cargo deny check` | Dependency tidak layak |
| Format & lint | `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings` | Standar kode |

Catatan target: sebagian crate hanya untuk wasm. `cargo clippy --workspace` harus
dijalankan dengan kesadaran target, sesuai `AGENTS.md` §10.

---

## 12. Contoh Konkret

Contoh berikut menunjukkan **bentuk** kode yang dituju. Semua bertanda *rencana* dan
belum ada di repository.

**Port yang dideklarasikan Application, diimplementasikan Infrastructure:**

```rust
// crates/application/src/ports/lesson_repository.rs — RENCANA
use lingua_domain::catalog::{Lesson, LessonId};
use lingua_domain::error::DomainError;

#[async_trait::async_trait]
pub trait LessonRepository: Send + Sync {
    async fn find_published(&self, id: LessonId) -> Result<Option<Lesson>, DomainError>;
    async fn list_by_unit(&self, unit_id: UnitId) -> Result<Vec<Lesson>, DomainError>;
}
```

```rust
// crates/infrastructure/src/persistence/pg_lesson_repository.rs — RENCANA
pub struct PgLessonRepository { pool: sqlx::PgPool }

#[async_trait::async_trait]
impl LessonRepository for PgLessonRepository {
    async fn find_published(&self, id: LessonId) -> Result<Option<Lesson>, DomainError> {
        // sqlx::query_as! dengan klausa WHERE deleted_at IS NULL AND status = 'published'
        // lalu dipetakan ke entity domain — bukan mengembalikan row mentah ke atas.
    }
}
```

**Invariant yang hidup di domain dan diuji sebagai fungsi murni:**

```rust
// crates/domain/src/gamification/streak.rs — RENCANA
impl Streak {
    /// Menambah satu hari pada streak bila `today` (di timezone user) adalah hari
    /// berikutnya setelah `last_activity_day`. Idempoten untuk hari yang sama.
    pub fn record_activity(&mut self, today: CalendarDay) -> StreakUpdate {
        // Tidak ada I/O. Tidak ada `Utc::now()`. Waktu adalah parameter.
    }
}
```

Bentuk terakhir itu penting: karena waktu adalah parameter, aturan streak dapat diuji
tanpa memanipulasi jam sistem, dan tidak pernah menjadi flaky.

---

## 13. Dependency

| Dependency | Versi terpin | Peran dalam arsitektur |
| --- | --- | --- |
| Rust | stable 1.100 (channel `stable`) | Kompilasi seluruh workspace. |
| Dioxus | `=0.7.10` | SSR, web, admin, mobile. |
| Axum | `0.8.9` | Router tunggal, middleware, REST. |
| Tokio | `1.54` | Runtime async. |
| SQLx | `0.9.1` | Repository + `sqlx::migrate!`. |
| PostgreSQL | 17 | Sumber kebenaran. |
| Valkey / Redis | 8 (Valkey) | Cache, rate limit, queue. |
| S3-compatible | MinIO (dev) | Media. |
| tracing | stabil terkini | Observability. |

MSRV efektif ditentukan oleh dependency tertinggi. `sqlx 0.9.1` mensyaratkan Rust
**1.94.0**, lebih tinggi daripada `dioxus 0.7.10` (1.83.0), `tokio 1.54.1` (1.85), dan
`axum 0.8.9` (1.80). Karena toolchain di sini 1.100, tidak ada konflik. Rinciannya di
`docs/02-architecture/technology-stack.md`.

---

## 14. Security Consideration

| Area | Risiko | Mitigasi arsitektural |
| --- | --- | --- |
| Batas klien | Klien dimanipulasi untuk memberi XP/progress palsu | Server-authoritative; klien mengirim event ber-`event_id`, server menghitung. |
| Otorisasi | Menyembunyikan tombol dianggap sebagai kontrol | Permission **selalu** dicek di backend, di use case, bukan di komponen. |
| SSR | Data milik satu user bocor ke render user lain | State SSR di-scope per request; tidak ada cache halaman yang mengandung data terautentikasi. |
| Enumerasi | Error berbeda membocorkan keberadaan resource | 404 dan 403 dipetakan konsisten; detail internal tidak diekspos. |
| Rate limiting | Brute force pada login | Batas per-IP dan per-akun di middleware + counter Valkey; lockout sesuai `AUTH_LOGIN_LOCKOUT_SECONDS`. |
| Secret | Kredensial masuk image/log | Hanya dari env; startup gagal bila placeholder produksi terdeteksi. |
| Media | Objek publik tanpa kontrol | Bucket privat (`mc anonymous set none`), akses lewat presigned URL ber-TTL. |
| Transaksi | State parsial saat gagal | Satu transaksi lintas tabel untuk operasi yang harus konsisten. |
| Worker | Job diproses sebelum data commit | Publish job hanya setelah COMMIT. |
| Dependency | Supply chain | `cargo deny` + review lisensi sebelum menambah crate. |

Ancaman lebih rinci (STRIDE, permission matrix, audit logging) ada di `docs/08-security/*`
dan akan ditulis pada fase dokumentasi berikutnya.

---

## 15. Acceptance Criteria

Dokumen ini dinyatakan terpenuhi, dan implementasi dinyatakan sesuai arsitektur, bila
seluruh poin berikut terbukti:

- [ ] Workspace Cargo memiliki crate sesuai §4.1, dan `cargo metadata` menunjukkan
      arah dependency tanpa siklus.
- [ ] `cargo tree -p lingua-domain` **tidak** memuat `dioxus`, `axum`, `sqlx`, `tokio`.
- [ ] `api-server` menjalankan **satu** listener HTTP yang melayani halaman SSR **dan**
      `/api/v1` (dibuktikan dengan test integrasi, bukan asumsi).
- [ ] Route `/api/v1/*` menang atas fallback SSR untuk path yang sama.
- [ ] Setiap kemampuan bisnis yang diekspos ke klien punya endpoint REST `/api/v1`;
      tidak ada kemampuan yang hanya tersedia lewat Server Function.
- [ ] `apps/mobile` tidak mengaktifkan feature `server` dan tidak memanggil Server
      Function.
- [ ] Middleware request-id dan tracing mencakup request halaman **dan** request API.
- [ ] Operasi submit attempt bersifat idempotent terhadap `event_id` yang sama
      (dibuktikan test integrasi dengan PostgreSQL nyata).
- [ ] Job latar dipublikasikan hanya setelah transaksi commit (dibuktikan test).
- [ ] Tidak ada log yang memuat token, password, cookie, atau PII.
- [ ] Seluruh diagram pada dokumen ini konsisten dengan `deployment-architecture.md`.

---

## 16. Referensi

**Internal**

- `AGENTS.md` §2 (constraint), §4 (struktur & arah dependency), §6–§9.
- `docs/README.md` §4 (aturan kontribusi dokumentasi).
- `docs/00-discovery/01-repository-audit.md` — F-01…F-10, D-01…D-09, §10.
- `docs/02-architecture/architecture-decisions.md`
- `docs/02-architecture/technology-stack.md`
- `docs/02-architecture/folder-structure.md`
- `docs/02-architecture/domain-design.md`
- `docs/02-architecture/deployment-architecture.md`
- `docs/adr/0001-rust-first-architecture.md`
- `docs/adr/0002-dioxus-framework.md`
- `docs/adr/0003-axum-backend.md`

**Eksternal**

- Dioxus 0.7 — `dioxus::serve` dan kustomisasi `axum::Router`:
  <https://dioxuslabs.com/learn/0.7/llms-full.txt>
- Dioxus 0.7 guide: <https://dioxuslabs.com/learn/0.7/>
- Axum 0.8.9 — `Router::nest`, `Router::merge`, `axum::serve`,
  `with_graceful_shutdown`: <https://docs.rs/axum/0.8.9/axum/>
- Tokio: <https://tokio.rs/>
- SQLx 0.9.1: <https://docs.rs/sqlx/0.9.1/sqlx/>
- PostgreSQL 17: <https://www.postgresql.org/docs/17/>

> **Catatan verifikasi.** Signature `dioxus::serve`, `dioxus::server::router`, dan
> pola penambahan route/layer ke router Dioxus telah diverifikasi terhadap dokumentasi
> resmi Dioxus 0.7. Sintaks path parameter Axum 0.8 (`{id}`, bukan `:id`) juga
> terverifikasi. Nama eksak tipe builder `ServeConfig`/`ServeConfigBuilder` pada jalur
> alternatif (`serve_dioxus_application`) **berbeda antar contoh** di dokumentasi dan
> harus diverifikasi ulang terhadap `docs.rs/dioxus-server/0.7.10` saat implementasi.
