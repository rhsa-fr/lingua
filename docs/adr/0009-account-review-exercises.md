# ADR-0009 — Akun Lengkap, Review SM-2, dan Tipe Latihan Baru

| Field | Nilai |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2027-01-01 |
| **Deciders** | Lead produk / arsitek proyek |
| **Supersedes** | — |
| **Superseded by** | — |
| **Melengkapi** | ADR-0002 (Next.js web learner), ADR-0008 (HeroUI v3/Playful Clay) |

## Context

Vertical slice sebelumnya sudah menjalankan register → verifikasi akun tertunda →
login → katalog → lesson → progress, tetapi fitur learner belum utuh:

1. Verifikasi email belum benar-benar mengirim pesan (token hanya tersimpan di
   database), reset/lupa password dan ganti password belum ada, dan rate limit
   login belum ditegakkan. Akibatnya akun hasil registrasi tidak bisa masuk
   tanpa intervensi database, dan endpoint auth rentan brute force.
2. Profil dan preferensi learner belum bisa dibaca/diubah lewat API. Target
   harian, zona waktu, kuota review, dan preferensi tampilan belum punya tempat
   permanen; batas hari untuk XP/streak masih memakai UTC.
3. Domain review/SRS (SM-2) dan tabel kosakata sudah dirancang di
   `docs/03-database/database-design.md`, tetapi belum ada alur yang membuat
   kartu dari lesson, menjadwalkan ulang, atau menampilkan antrean review.
4. Learning engine baru menilai pilihan ganda dan teks bebas. Tipe latihan
   `match_pairs` dan `order_tokens` sudah ada di dokumen produk dan di skema
   konten (sebagai `exercise_type`), tetapi belum bisa dikirim, dinilai, atau
   dirender UI.
5. Belum ada CI yang menjalankan QA Rust + frontend; build hanya diverifikasi
   manual di host referensi.

Constraint yang mengikat (AGENTS.md §2): backend tetap Rust/Axum, PostgreSQL 17,
SQLx, server-authoritative, modular monolith; frontend web tetap Next.js 16.5.3
+ HeroUI v3; migration append-only; tidak boleh ada UI palsu/endpoint kosong;
secret tidak boleh masuk kode/log.

## Decision

### 1. Penyelesaian autentikasi dan pengiriman email

- Endpoint baru di `/api/v1/auth/*`: `POST /verify-email`,
  `POST /resend-verification`, `POST /forgot-password`, `POST /reset-password`.
  `resend-verification` dan `forgot-password` selalu menjawab `202` dengan pesan
  netral agar tidak bisa dipakai menebak keberadaan akun; rate limit tetap
  berlaku sebelum pengecekan akun.
- Adapter email berada di balik port `EmailSender`
  (`crates/application/src/ports.rs`):
  - `SmtpEmailSender` (`lettre` 0.11, Tokio + rustls) untuk pengiriman nyata.
  - `OutboxEmailSender` untuk dev: menulis `.eml` ke `EMAIL_OUTBOX_DIR`
    (default `var/email-outbox`) sehingga verifikasi bisa diuji tanpa Docker
    atau SMTP server.
  - `InMemoryEmailSender` untuk test integrasi deterministik.
  - `UnconfiguredEmailSender` untuk komposisi yang belum punya email; register
    menjawab `503 service_unavailable` alih-alih berpura-pura mengirim.
  - Startup `staging`/`production` menolak berjalan tanpa `SMTP_HOST`.
- Token verifikasi dan reset dibuat acak (opaque), hanya hash SHA-256 yang
  disimpan, sekali pakai, dan kedaluwarsa (`AUTH_EMAIL_VERIFICATION_TTL_SECONDS`,
  `AUTH_PASSWORD_RESET_TTL_SECONDS`). Tautan email dibangun dari `WEB_APP_URL`
  (`/verify-email?token=...`, `/reset-password?token=...`).
- Reset password mengganti hash dan mencabut **semua** sesi pengguna. Ganti
  password dari dalam aplikasi (`POST /api/v1/me/password`) mewajibkan password
  saat ini dan mencabut semua sesi **lain** sambil mempertahankan sesi pemanggil.
  Policy password dicek sebelum token reset dikonsumsi agar typo tidak membakar
  tautan.
- Rate limit auth memakai fixed window PostgreSQL (`rate_limit_counters`,
  `PgRateLimiter`) dengan kunci `auth:{action}:{SHA-256(identifier)}` untuk
  `login`, `resend-verification`, dan `forgot-password`. Batas diatur
  `RATE_LIMIT_AUTH_PER_MINUTE` (`0` menonaktifkan). Respons `429` menyertakan
  header `Retry-After`; lockout akun juga memakai `Retry-After` berdasarkan
  `locked_until` yang tersimpan.
- Refresh token tetap opaque dan dirotasi; web melakukan single-flight
  refresh-once-and-retry saat access token kedaluwarsa (lihat bagian frontend).

### 2. Profil, preferensi, dan batas hari lokal

- Endpoint `GET /api/v1/me/profile` dan `PUT /api/v1/me/profile` (full replace).
  Payload divalidasi di application layer: `display_name` 1–80 karakter,
  `bio` ≤ 1000, `country_code` dua huruf ISO (dinormalisasi kapital), `birth_year`
  1900–2100, `timezone` IANA valid via `chrono-tz` 0.10 (default
  `Asia/Jakarta`), `daily_goal_minutes` 5–240, `new_cards_per_day` 0–500,
  `review_cards_per_day` 0–1000, `ui_locale` `^[a-z]{2}(-[A-Z]{2})?$`, `theme`
  `system|light|dark`, serta boolean `reduced_motion`, `audio_autoplay`,
  `show_romanization`.
- Update berjalan dalam satu transaksi yang meng-upsert `user_profiles` dan
  `user_preferences`. User baru yang belum punya baris preferensi dibaca dengan
  nilai default yang sama dengan default kolom.
- Batas hari kalender untuk XP hari ini, streak, dan hitungan review harian
  memakai `application::time::local_day(now, timezone)`; waktu tetap disimpan
  UTC (`timestamptz`). Bila timezone tidak dikenal saat pembacaan, helper jatuh
  ke UTC (kegagalan baca tidak memblokir progres), sedangkan input API divalidasi
  ketat.

### 3. Kosakata dan review SRS

- Migration `0004_account_vocabulary_review.sql` menambahkan `user_preferences`,
  `password_reset_tokens`, `rate_limit_counters`, `vocabulary_entries`,
  `user_vocabulary`, `review_cards`, `review_schedules`, `review_history`, index
  unik/parsial, constraint, dan trigger `updated_at`; `review_history` memakai
  trigger `prevent_mutation()` (append-only).
- Kartu tidak dibuat lewat endpoint terpisah pada slice ini. Saat lesson
  **lulus**, repository menyimpan `user_vocabulary` + `review_cards` +
  `review_schedules` untuk `entry_ids` pada blok `vocabulary_list`. Operasi
  idempoten: unique index mencegah duplikat, pengulangan lesson hanya
  memperbarui `last_seen_at`; kartu baru langsung jatuh tempo.
- Endpoint `/api/v1/review/*`: `GET /summary`, `GET /due` (berpaginasi),
  `GET /suspended` (berpaginasi), `POST /{card_id}/grade`,
  `POST /{card_id}/suspend`, `POST /{card_id}/resume`.
- Penjadwalan memakai crate murni `lingua-spaced-repetition` (SM-2). Server
  memegang semua perhitungan: grade `again|hard|good|easy`, interval, ease,
  `repetitions`, `lapses`, dan `due_at`. Grade hanya diterima untuk kartu milik
  pengguna yang tidak ditangguhkan dan sudah jatuh tempo (`due_at <= now`);
  pelanggaran → `409`. Kartu milik pengguna lain atau tidak ada → `404`.
- Kuota harian (`review_cards_per_day`) membatasi jumlah item yang dikembalikan
  `/due` berdasarkan sisa kuota hari lokal (`reviewed_today` dihitung dari
  `review_history.reviewed_at >= awal hari lokal`). Field `total` pada
  `Page<ReviewCardView>` tetap melaporkan seluruh kartu jatuh tempo, bukan hanya
  yang lolos kuota. Grade langsung tidak ditolak oleh kuota.
- Setiap grade menulis `review_history` (sebelum/sesudah interval dan ease,
  `response_ms`), memperbarui `review_cards`, menandai jadwal pending sebagai
  `completed` dan membuat jadwal berikutnya (`due_date` = tanggal UTC sesuai
  constraint database), serta menaikkan `user_activity_logs.reviews_completed`
  dalam satu transaksi.
- Suspend mengisi `suspended_at` (kartu hilang dari antrean dan summary
  `due_count`), resume mengosongkannya tanpa mengubah state SM-2. `GET /suspended`
  ditambahkan agar UI dapat menampilkan dan melanjutkan kartu yang ditangguhkan
  tanpa jalan buntu.
- `new_cards_per_day` disimpan dan divalidasi sebagai preferensi, tetapi
  pemisahan antrean kartu baru vs kartu review belum diterapkan pada slice ini;
  seluruh kartu jatuh tempo saat ini dianggap antrean review.

### 4. Tipe latihan `match_pairs` dan `order_tokens`

- `ExerciseView` membawa `tokens` (bank token teracak), `pairs_left`,
  `pairs_right`. `AnswerInput` menerima `tokens: Vec<String>` (urutan id token)
  dan `pairs: Vec<PairAnswer{left_id,right_id}>`. `ExerciseResultView` membawa
  `correct_tokens` dan `correct_pairs` yang **hanya** diisi setelah attempt
  dinilai (sebelumnya kosong).
- Penilaian tetap di `crates/learning-engine`:
  - `order_tokens`: urutan id token harus sama persis dengan kunci.
  - `match_pairs`: kredit parsial `jumlah_pasangan_benar_unik / total_pasangan`;
    pasangan yang dikirim berulang dideduplikasi sehingga tidak bisa
    menggelembungkan skor; `is_correct` hanya benar bila semua pasangan cocok.
  - `selected_option_id`/`text`/`tokens`/`pairs` dipilih berdasarkan tipe
    exercise; jawaban kosong untuk tipe yang sesuai diperlakukan tidak dijawab.
- Seed dev menambah kosakata dan blok `vocabulary_list` untuk lesson 2–4 serta
  exercise `0714`–`0717` (dua `match_pairs`, dua `order_tokens`). Lesson 1 tidak
  diubah.

### 5. Frontend web learner

- Route baru: `/verify-email` (verifikasi otomatis dari query `token` + form
  kirim ulang), `/forgot-password`, `/reset-password`, `/review`, `/settings`.
- `/login` menangani `email_not_verified` dengan aksi kirim ulang; `/register`
  mempertahankan copy sukses persis "Akun dibuat. Cek email untuk verifikasi
  sebelum masuk." dan menyediakan kirim ulang.
- `/review` mengambil summary + antrean + kartu ditangguhkan + profil (untuk
  `show_romanization`) secara paralel, menampilkan state loading/error/empty/
  signed-out/batas harian, alur reveal manual lalu self-grade
  (Lagi/Sulit/Bagus/Mudah) dengan `response_ms` terukur, menampilkan interval
  hasil server, serta aksi suspend/resume.
- `/settings` memakai `GET/PUT /me/profile` penuh dan `POST /me/password`,
  menampilkan state loading/error/signed-out dan validasi per field. Navigasi
  header, menu mobile, tab bar bawah, footer, dan dashboard menautkan Review
  dan Pengaturan.
- `src/lib/api.ts` tetap satu-satunya modul yang memanggil `fetch`; DTO
  dicerminkan di `src/lib/types.ts`. Sesi tetap di `localStorage` (hardening
  HttpOnly cookie tetap catatan ADR-0002). 401 dengan token memicu satu
  single-flight refresh; request diulang sekali dengan access token baru.

### 6. Deviations migration 0004 dan operasional

Deviasi dari draf awal `docs/03-database/database-design.md` dicatat di header
migration dan dokumen database:

- `user_preferences.timezone` ditambahkan agar target/streak/review mengikuti
  kalender lokal learner.
- `rate_limit_counters` disimpan di PostgreSQL sampai Redis/Valkey benar-benar
  di-wire sebagai shared store; tabel ini ephemeral dan boleh dipangkas.
- `vocabulary_entries.level_id` dihilangkan karena tabel `language_levels`
  belum ada (kebijakan yang sama dengan migration 0002 untuk `courses.level_id`).
- Migration `0004` sudah diterapkan dan tidak boleh diedit; perubahan skema
  berikutnya wajib migration baru.

Operasional: GitHub Actions CI menjalankan QA Rust (fmt, check, clippy
`-D warnings`, test dengan PostgreSQL 17 sebagai service) dan QA web (lint,
typecheck, build). Workflow meng-override `RUSTUP_TOOLCHAIN` ke toolchain Linux
stabil karena `rust-toolchain.toml` host referensi mem-pin triple Windows GNU.

## Consequences

### Positif

- Alur akun lengkap dan bisa diuji tanpa layanan eksternal berkat outbox dev
  dan adapter email di balik trait; produksi tetap menolak start tanpa SMTP.
- Semua keputusan penjadwalan, kuota, dan penilaian tetap di server; klien
  hanya menampilkan dan mengirim event/jawaban.
- Learner mendapat loop belajar utuh: lesson → kartu kosakata → review harian →
  XP/streak dengan batas hari lokal.
- Dua tipe latihan baru memperkaya variasi tanpa membocorkan kunci jawaban dan
  tanpa menambah dependensi frontend.
- CI menangkap regresi Rust + database nyata dan build web pada setiap push/PR.

### Negatif / risiko

- Pengiriman email berjalan sinkron di request. Kegagalan SMTP sementara saat
  register dapat meninggalkan akun `pending_verification` yang sudah tersimpan
  meski respons error; pengguna bisa memulihkan lewat kirim ulang verifikasi.
  Outbox/retry worker adalah pekerjaan lanjutan.
- Rate limiter PostgreSQL menulis satu baris per request auth dan berbagi beban
  dengan database utama; belum ada job pembersihan `rate_limit_counters` dan
  belum ada rate limit per IP. Redis/Valkey tetap target jangka menengah.
- `new_cards_per_day` belum membatasi antrean secara terpisah; semua kartu
  jatuh tempo adalah antrean review.
- Review self-grade mengandalkan kejujuran learner (sesuai desain PRD); belum
  ada statistik kualitas jawaban atau deteksi penyalahgunaan.
- Belum ada automated test frontend (hanya lint/typecheck/build + QA manual);
  suite komponen/E2E perlu ditambahkan saat route web bertambah besar.
- CI workflow baru ditulis dan belum pernah dijalankan di GitHub Actions sampai
  perubahan ini di-push.

### Netral

- `docs/03-database/database-design.md` tetap menjadi spesifikasi konseptual;
  implementasi aktual dicatat pada bagian tambahan di dokumen tersebut.
- `new_cards_per_day` dan `audio_autoplay` tetap disimpan sebagai preferensi
  masa depan yang valid, bukan data palsu.

## Alternatives Considered

1. **Rate limit di Redis/Valkey sekarang** — ditolak sementara: layanan belum
   di-wire dan integration test tidak boleh bergantung pada container tambahan;
   upsert atomik PostgreSQL sudah benar lintas proses dan mudah diganti nanti.
2. **JWT stateless untuk access token** — ditolak: sesi opaque + hash sudah
   dipakai, memungkinkan logout pencabutan seketika; tidak perlu menambah
   kompleksitas kunci.
3. **Kirim email lewat job queue/outbox background sekarang** — ditunda: belum
   ada worker/queue di repo; adapter + outbox file dev memberi jalur yang jujur
   untuk sekarang, risiko dicatat.
4. **FSRS untuk SRS** — ditolak: butuh data review nyata untuk kalibrasi;
   baseline SM-2 sudah teruji dan sesuai PRD.
5. **Grading `match_pairs`/`order_tokens` di client** — ditolak: melanggar
   server-authoritative dan membocorkan kunci jawaban.
6. **LLM untuk jawaban teks bebas** — di luar ruang lingkup; aturan penilaian
   deterministik lebih dulu.
7. **Kartu review dibuat manual lewat endpoint vocabulary** — ditunda: slice
   ini membuat kartu otomatis dari lesson lulus; CRUD kosakata manual masuk
   phase konten/admin berikutnya.

## References

- `AGENTS.md` §2, §6, §8, §9, §10, §11
- `docs/01-product/product-requirements.md` (auth, review/SRS, gamifikasi)
- `docs/03-database/database-design.md` §10.2, §10.6, §17
- `docs/04-backend/api-reference.md`
- `docs/05-frontend/web-architecture.md`
- `migrations/0004_account_vocabulary_review.sql`
- `crates/application/src/{auth,profile,review,time}.rs`
- `crates/infrastructure/src/{email,rate_limiter,profile_repository,review_repository}.rs`
- `crates/learning-engine/src/lib.rs`
- `apps/api-server/tests/account_review_db.rs`
- ADR-0002 — Next.js web frontend
- ADR-0008 — HeroUI v3, Motion, dan Visual Clay
- RFC 9457 — Problem Details for HTTP APIs

## Addendum 2027-01-02 — copy pembelajar & test frontend

- **Copy UI:** teks yang dilihat pembelajar di luar konten pelajaran disederhanakan
  ke bahasa Indonesia sehari-hari (mis. "Review kosakata" → "Ulangi kosakata",
  "Password" → "Kata sandi", "Verifikasi email" → "Konfirmasi email", "XP" →
  "poin", "Streak" → "hari beruntun", "jatuh tempo" → "perlu diulang"). Copy sukses
  register kini "Akun dibuat. Cek email untuk konfirmasi sebelum masuk."
  Identifier kode, field DTO/API, dan istilah internal tidak berubah; glossary di
  `docs/05-frontend/web-architecture.md`.
- **Test frontend:** ditambahkan Vitest + jsdom + Testing Library (`npm test`, 4
  file/32 test) dan Playwright E2E lokal (`npm run test:e2e`, 7 test) untuk copy,
  overflow 320/390/desktop, reduced-motion, RTL Arab, lesson Jepang/Korea, dan
  halaman kosakata. CI job web kini menjalankan `npm test` sebelum `npm run build`;
  E2E tetap lokal karena membutuhkan API + PostgreSQL + seed dev.
