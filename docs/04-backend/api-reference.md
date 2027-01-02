# Referensi API

> **Status dokumen:** parsial. Dokumen ini **hanya** mencantumkan endpoint yang
> benar-benar di-mount dan diuji di `apps/api-server`. Endpoint yang belum ada
> tidak ditulis sebagai rencana di sini — rencana ada di PRD.

## 1. Tujuan

Menjadi kontrak HTTP yang dapat dipercaya: setiap baris di sini dapat diverifikasi
dengan menjalankan server dan memanggil endpoint-nya. Bila dokumen dan kode
berbeda, keduanya diperbaiki dalam commit yang sama (AGENTS.md §11).

## 2. Ruang Lingkup

| Termasuk | Tidak termasuk |
| --- | --- |
| Auth lengkap (verifikasi email, reset/ganti password, rate limit), profil/preferensi, katalog, lesson/attempt, progress, vocab & review SRS | Endpoint admin/CMS, mobile, CRUD kosakata manual, upload media |
| Format error HTTP Problem Details + `Retry-After` | Skema database (lihat `docs/03-database/`) |
| Kontrak katalog, lesson attempt (termasuk `match_pairs`/`order_tokens`), dan progress | Webhook/pembayaran (di luar MVP) |

Diuji oleh `api_surface.rs`, `auth_db.rs`, `learning_db.rs`, dan
`account_review_db.rs`. **Base URL:** `http://<host>:<port>` — tidak ada prefix
global selain `/api/v1` untuk endpoint bisnis; probe dan metadata berada di root.

## 3. Konvensi Umum

- Konten: `application/json`.
- Waktu: RFC 3339 dengan offset UTC (`2026-12-08T13:47:56.357176100+00:00`).
  Semua waktu disimpan UTC; batas hari kalender (XP/streak/review) dihitung
  dengan IANA timezone dari `user_preferences` (default `Asia/Jakarta`).
- Error: HTTP Problem Details (`code`, `title`, `status`, `detail`, `errors?`,
  `request_id?`). Implementasi: `apps/api-server/src/error.rs`. Format string
  mengikuti implementasi saat ini (`code`, bukan `type`); bila kebutuhan RFC 9457
  `type` URI muncul, keduanya dipetakan di satu tempat.
- Respons `429` (`rate_limited` atau `account_locked`) menyertakan header
  `Retry-After` dalam detik.
- Pagination: `?page=` (mulai 1) dan `?page_size=` (1–100, default 20);
  pelanggaran → `400 bad_request`. Semua list mengembalikan
  `Page<T> = {items, page, page_size, total}`.
- Versi API: prefix path `/api/v1`. Probe sistem sengaja tidak berversi.
- CORS: origin dari `CORS_ALLOWED_ORIGINS` (default `localhost`/`127.0.0.1`
  port 8080 dan 8081); metode `GET`, `POST`, `PUT`, `OPTIONS`; header
  `Content-Type` dan `Authorization`. Kredensial dikirim sebagai header bearer,
  bukan cookie.
- Autentikasi: `Authorization: Bearer <access_token>`.

## 4. Endpoint yang Tersedia

### 4.1 `GET /health/live`

Liveness probe. Menjawab selama proses hidup; dipakai orkestrator untuk
memutuskan restart, bukan kesiapan menerima trafik.

| Status | Body |
| --- | --- |
| `200` | `{"status":"ok"}` |

### 4.2 `GET /health/ready`

Readiness probe. Menjawab `200` **hanya** bila `DATABASE_URL` terkonfigurasi dan
database menjawab `SELECT 1` dalam 2 detik.

| Status | Arti | Body |
| --- | --- | --- |
| `200` | Semua dependensi menjawab | `{"ready":true}` |
| `503` | `DATABASE_URL` belum diset | `{"ready":false,"detail":"database_url is not configured"}` |
| `503` | Database tidak terjangkau | `{"ready":false,"detail":"database is unreachable"}` |
| `503` | Database tidak menjawab query | `{"ready":false,"detail":"database did not answer"}` |

Probe ini sengaja **tidak** berpura-pura sehat saat dependensi belum ada.

### 4.3 `GET /system/version`

Metadata build.

| Status | Body |
| --- | --- |
| `200` | `{"name":"lingua-app","version":"0.1.0"}` |

`name`/`version` diambil dari `CARGO_PKG_*` saat kompilasi, bukan hardcoded.

### 4.4 `GET /api/v1/ping`

Endpoint yang dipakai test integrasi dan monitoring untuk memastikan router serta
dokumen OpenAPI termuat.

| Status | Body |
| --- | --- |
| `200` | `{"pong":true,"server_time":"<RFC 3339>"}` |

### 4.5 Auth (`/api/v1/auth/*`)

Diimplementasikan di `apps/api-server/src/routes/auth.rs` di atas use case
`lingua_application::auth` dan adapter PostgreSQL di `crates/infrastructure`.
Tanpa database terkonfigurasi, endpoint ini menjawab `503` (bukan data palsu).

| Method | Path | Body | Sukses | Error |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | `{email, password, display_name}` | `201` `UserView` (status `pending_verification`) | `409` email terdaftar, `422` validasi, `503` email belum dikonfigurasi |
| `POST` | `/api/v1/auth/verify-email` | `{token}` | `200` `UserView` (status `active`) | `400` `invalid_token` (tidak ada/sudah dipakai), `410` `token_expired` |
| `POST` | `/api/v1/auth/resend-verification` | `{email}` | `202` `MessageView` netral | `429` `rate_limited`, `503` email belum dikonfigurasi |
| `POST` | `/api/v1/auth/forgot-password` | `{email}` | `202` `MessageView` netral | `429` `rate_limited`, `503` email belum dikonfigurasi |
| `POST` | `/api/v1/auth/reset-password` | `{token, new_password}` | `204` (semua sesi dicabut) | `400` `invalid_token`, `410` `token_expired`, `422` policy password |
| `POST` | `/api/v1/auth/login` | `{email, password, device_label?}` | `200` `TokenPair` | `401` `unauthenticated`, `403` `email_not_verified`/`forbidden`, `429` `account_locked`/`rate_limited` |
| `POST` | `/api/v1/auth/refresh` | `{refresh_token}` | `200` `TokenPair` (dirotasi) | `401` token tidak valid/kadaluarsa/dipakai ulang |
| `POST` | `/api/v1/auth/logout` | `{refresh_token}` | `204` | `401` refresh token tidak valid |
| `GET` | `/api/v1/auth/me` | header `Authorization: Bearer <access_token>` | `200` `UserView` | `401` sesi tidak valid |

Aturan yang ditegakkan:

- **Password:** minimal 12 karakter, maksimal 128 byte, tidak boleh kosong;
  di-hash Argon2id di `spawn_blocking` (parameter dari env).
- **Verifikasi email:** register membuat user `pending_verification` dan
  mengirim tautan `WEB_APP_URL/verify-email?token=...`. Token opaque hanya
  disimpan hash SHA-256, sekali pakai, TTL
  `AUTH_EMAIL_VERIFICATION_TTL_SECONDS`. Login sebelum verifikasi ditolak
  dengan `403 email_not_verified`.
- **Anti-enumeration:** `resend-verification` dan `forgot-password` selalu
  menjawab `202` dengan pesan netral untuk email valid, tidak valid, terdaftar,
  maupun tidak; email hanya dikirim bila akun ada dan relevan (pending untuk
  verifikasi; akun terdaftar untuk reset). Rate limit tetap diterapkan sebelum
  pengecekan.
- **Reset password:** token reset sekali pakai, TTL
  `AUTH_PASSWORD_RESET_TTL_SECONDS`. Policy password divalidasi **sebelum** token
  dikonsumsi agar typo tidak membakar tautan. Reset sukses mencabut seluruh sesi
  aktif (`password_change`).
- **Ganti password:** lihat §4.9; mempertahankan sesi pemanggil, mencabut sesi
  lain.
- **Rate limit auth:** fixed window per identifier (email di-hash SHA-256) untuk
  `login`, `resend-verification`, dan `forgot-password`; batas
  `RATE_LIMIT_AUTH_PER_MINUTE` per 60 detik (`0` menonaktifkan). Counter disimpan
  di tabel PostgreSQL `rate_limit_counters` (atomik lintas proses) dan respons
  pelanggaran `429 rate_limited` membawa `Retry-After`.
- **Lockout akun:** setelah `AUTH_MAX_LOGIN_ATTEMPTS` gagal, akun terkunci
  `AUTH_LOGIN_LOCKOUT_SECONDS`; respons `429 account_locked` membawa
  `Retry-After` dari `locked_until` tersimpan.
- **Token sesi:** opaque, disimpan hanya sebagai hash SHA-256. Refresh token
  diputar tiap pemakaian; pemakaian ulang token lama mencabut seluruh keluarga
  token. Logout mencabut sesi sisi server sehingga access token lama langsung
  mati.
- **Email:** adapter `SmtpEmailSender` (lettre) dipakai bila `SMTP_HOST` diisi;
  `staging`/`production` menolak boot tanpa `SMTP_HOST`. Di development tanpa
  SMTP, email ditulis sebagai `.eml` ke `EMAIL_OUTBOX_DIR` (default
  `var/email-outbox`). Test memakai `InMemoryEmailSender`.

### 4.6 Katalog (`/api/v1/languages`, `/api/v1/courses`)

Publik (tanpa token). Bila request membawa token yang valid, `CourseView`
menyertakan status pendaftaran pengguna; token tidak valid diperlakukan sebagai
anonim pada endpoint baca ini.

| Method | Path | Query | Sukses | Error |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/languages` | `page`, `page_size` | `200` `Page<LanguageView>` | `400` paginasi tidak valid |
| `GET` | `/api/v1/courses` | `language_id?`, `page`, `page_size` | `200` `Page<CourseView>` | `400` paginasi tidak valid |
| `GET` | `/api/v1/courses/{course_id}` | — | `200` `CourseDetailView` (unit + lesson, flag `completed`) | `404` kursus tidak ada/tidak terbit |

`CourseView.lesson_count` hanya menghitung lesson `published`; kursus yang belum
terbit tidak pernah muncul.

### 4.7 Lesson (`/api/v1/lessons/{lesson_id}`)

| Method | Path | Sukses | Error |
| --- | --- | --- | --- |
| `GET` | `/api/v1/lessons/{lesson_id}` | `200` `LessonView` (blok teks + exercise + opsi/token/pasangan) | `404` lesson tidak ada/tidak terbit |

`LessonView` **tidak pernah** memuat `is_correct`, `correct_option`,
`correct_tokens`, `correct_pairs`, atau kunci jawaban lain; kebenaran hanya
dikirim setelah attempt dinilai. Ditegakkan oleh `learning_db.rs`
(`catalog_is_public_and_never_exposes_answer_keys`).

Field tambahan `LessonView` dan `LessonBlockView` (sejak ADR-0010):

- `LessonView.language_code` dan `LessonView.text_direction` (`ltr`/`rtl`) —
  dipakai UI untuk `dir`/`lang` teks target; Bahasa Arab memakai `rtl`.
- `LessonBlockView.illustration_key` — kunci ilustrasi opsional (kebab-case) untuk
  blok teks/kosakata; UI meresolusikan ke SVG lokal dan punya fallback kata kunci.
- `LessonBlockView.vocabulary` — daftar `VocabularyItemView` terstruktur untuk
  blok `vocabulary_list` (diisi lewat `payload.entry_ids` dalam satu query batch,
  tanpa N+1); kosong untuk blok lain. Item memuat `id`, `term`, `reading`,
  `romanization`, `part_of_speech`, `definition`, `definition_locale`,
  `example_sentence`, `example_translation`, dan `illustration_key`.

`ExerciseView` memuat field tambahan yang kosong untuk tipe lain:

- `tokens`: daftar `{id, label}` untuk `order_tokens` (bank token teracak).
- `pairs_left`, `pairs_right`: daftar `{id, label}` untuk `match_pairs`.

### 4.8 Enroll, attempt, dan progress (butuh sesi)

| Method | Path | Body | Sukses | Error |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/courses/{course_id}/enroll` | — | `200` `EnrollmentView` (idempoten; yang sudah ada dikembalikan) | `401`, `404` kursus tidak terbit |
| `POST` | `/api/v1/lessons/{lesson_id}/attempts` | `{answers:[{exercise_id, selected_option_id?, text?, tokens?, pairs?}]}` | `200` `AttemptResultView` | `401`, `404`, `409` belum enroll, `422` jawaban tidak dikenal/duplikat |
| `GET` | `/api/v1/me/enrollments` | — | `200` `Page<EnrollmentView>` | `401`, `400` paginasi |
| `GET` | `/api/v1/me/progress` | — | `200` `MyProgressView` (XP, level, streak, XP hari ini) | `401` |

Bentuk jawaban per tipe exercise:

| Tipe | Field jawaban | Penilaian server |
| --- | --- | --- |
| `multiple_choice`, `listen_select` | `selected_option_id` | benar/salah biner |
| `type_answer` (dan tipe teks lain) | `text` | normalisasi NFC, trim, lowercase, spasi dirapatkan; cocok dengan daftar `accepted_texts` |
| `order_tokens` | `tokens`: array id token berurutan | urutan harus sama persis dengan kunci |
| `match_pairs` | `pairs`: `[{left_id, right_id}]` | kredit parsial `pasangan benar unik / total pasangan` (dibulatkan ke bawah); pasangan duplikat dideduplikasi; `is_correct` hanya bila semua cocok |
| `speak_repeat`/audio | — | direkam, tidak dinilai otomatis (`awarded_percent = 0`) |

`ExerciseResultView` mengembalikan `is_correct`, `awarded_percent` (0–100),
`feedback`, dan kunci yang baru dibuka setelah grading:
`correct_option_id`, `correct_tokens` (khusus `order_tokens`), `correct_pairs`
(khusus `match_pairs`).

Aturan penilaian dan XP (PRD §8, dapat dikonfigurasi lewat `LEARNING_*`):

- Jawaban benar = 1 XP per exercise; bonus selesai lesson = 10 XP; lesson
  sempurna = +5 XP; penyelesaian pertama = +10 XP (tidak diulang).
- Lulus lesson = skor ≥ 70%. Attempt gagal tetap dicatat, tanpa bonus.
- XP masuk lewat ledger append-only `xp_transactions` dengan `idempotency_key`;
  total (`user_xp_totals`) adalah agregat turunan.
- Streak bertambah sekali per hari kalender **lokal pengguna** (IANA timezone
  dari `user_preferences`, default `Asia/Jakarta`) ketika XP hari itu mencapai
  `LEARNING_DAILY_GOAL_XP`; `xp_today` memakai batas hari lokal yang sama.
- Lesson yang **lulus** membuat/menyegarkan `user_vocabulary` dan membuat
  `review_cards` + `review_schedules` untuk `entry_ids` pada blok
  `vocabulary_list` secara idempoten (unique index mencegah duplikat; pengulangan
  hanya memperbarui `last_seen_at`). Kartu baru langsung jatuh tempo.
- Seluruh tulisan attempt + jawaban + completion + XP + streak + kartu review
  terjadi dalam satu transaksi.

### 4.9 Profil dan password (`/api/v1/me/*`, butuh sesi)

| Method | Path | Body | Sukses | Error |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/me/profile` | — | `200` `ProfileView` | `401` |
| `PUT` | `/api/v1/me/profile` | `UpdateProfileRequest` (full replace) | `200` `ProfileView` | `401`, `422` validasi field |
| `POST` | `/api/v1/me/password` | `{current_password, new_password}` | `204` (sesi lain dicabut) | `401`, `422` password lama salah / password baru tidak valid |

`ProfileView` = `id, email, status, display_name, bio, country_code, birth_year,
timezone, daily_goal_minutes, new_cards_per_day, review_cards_per_day, ui_locale,
theme, reduced_motion, audio_autoplay, show_romanization, created_at`.

`PUT` bersifat **full replace**: semua field berikut wajib dikirim dan
divalidasi sebelum menyentuh database; `user_profiles` dan `user_preferences`
di-upsert dalam satu transaksi.

| Field | Aturan | Default |
| --- | --- | --- |
| `display_name` | trim, 1–80 karakter, tidak kosong | dari register |
| `bio` | opsional; trim; kosong → `null`; maks 1000 karakter | `null` |
| `country_code` | opsional; 2 huruf A–Z, dinormalisasi kapital; kosong → `null` | `null` |
| `birth_year` | opsional; 1900–2100 | `null` |
| `timezone` | IANA timezone valid (`chrono-tz`), ≤ 64 karakter | `Asia/Jakarta` |
| `daily_goal_minutes` | 5–240 | `15` |
| `new_cards_per_day` | 0–500 | `20` |
| `review_cards_per_day` | 0–1000 | `100` |
| `ui_locale` | pola `^[a-z]{2}(-[A-Z]{2})?$` (mis. `id`, `en-US`) | `id` |
| `theme` | `system`, `light`, atau `dark` | `system` |
| `reduced_motion`, `audio_autoplay`, `show_romanization` | boolean | `false`, `true`, `true` |

`new_cards_per_day` disimpan sebagai preferensi; pada slice ini belum ada
pemisahan antrean kartu baru vs review (seluruh kartu jatuh tempo masuk antrean
review). `POST /me/password` memverifikasi password saat ini, menyimpan hash
Argon2id baru, lalu mencabut semua sesi lain (`password_change`) sambil
mempertahankan sesi yang dipakai memanggil.

### 4.10 Review SRS (`/api/v1/review/*`, butuh sesi)

| Method | Path | Body / Query | Sukses | Error |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/review/summary` | — | `200` `ReviewSummaryView` | `401` |
| `GET` | `/api/v1/review/due` | `page`, `page_size` | `200` `Page<ReviewCardView>` | `400` paginasi, `401` |
| `GET` | `/api/v1/review/suspended` | `page`, `page_size` | `200` `Page<ReviewCardView>` (terbaru ditangguhkan dulu) | `400` paginasi, `401` |
| `POST` | `/api/v1/review/{card_id}/grade` | `{grade: "again"\|"hard"\|"good"\|"easy", response_ms?}` | `200` `ReviewResultView` | `401`, `404` kartu milik user lain/tidak ada, `409` kartu ditangguhkan atau belum jatuh tempo, `400` path/JSON tidak valid |
| `POST` | `/api/v1/review/{card_id}/suspend` | — | `204` | `401`, `404` |
| `POST` | `/api/v1/review/{card_id}/resume` | — | `204` | `401`, `404` |

`ReviewSummaryView` = `{due_count, total_cards, suspended_cards,
reviewed_today, daily_limit}`:

- `due_count`: kartu aktif (`suspended_at IS NULL`) dengan `due_at <= now` dan
  kosakata/entri belum dihapus.
- `total_cards`: seluruh kartu milik pengguna (termasuk ditangguhkan).
- `reviewed_today`: jumlah baris `review_history` sejak awal hari lokal pengguna.
- `daily_limit`: `user_preferences.review_cards_per_day` (fallback 100).

`GET /due` mengurutkan `due_at ASC, id ASC`; jumlah item dibatasi sisa kuota
harian (`daily_limit - reviewed_today`, minimal 1, maksimum `page_size`). Bila
kuota habis, `items` kosong. `Page.total` tetap melaporkan seluruh `due_count`
(bukan hanya yang lolos kuota). Kartu yang ditangguhkan tidak pernah muncul.

`ReviewCardView` (dipakai `/due` dan `/suspended`) memuat field kosakata plus
`illustration_key` dan `text_direction` (`ltr`/`rtl` dari bahasa entri), sehingga
UI dapat merender ilustrasi dan arah teks target tanpa request tambahan.

`POST /grade` memakai SM-2 murni dari `crates/spaced-repetition`: server
menghitung ease, interval, `repetitions`, `lapses`, dan `due_at` berikutnya;
`response_ms` opsional dicatat di `review_history`. Grade tidak diblokir kuota
harian, tetapi tetap ditolak untuk kartu yang ditangguhkan atau belum jatuh
tempo. Respons `ReviewResultView` berisi state baru plus `reviewed_today` dan
`due_count` terbaru. Grade menulis `review_history` (append-only), memperbarui
`review_cards`, memindahkan jadwal pending ke `completed` dan membuat jadwal
berikutnya, serta menaikkan `user_activity_logs.reviews_completed` dalam satu
transaksi. `due_date` pada `review_schedules` mengikuti tanggal UTC sesuai
constraint database, sementara hitungan harian memakai hari lokal pengguna.

`POST /suspend` mengisi `suspended_at`; `POST /resume` mengosongkannya tanpa
mengubah state SM-2 (kartu bisa langsung jatuh tempo bila `due_at` sudah lewat).
`GET /suspended` mengembalikan kartu ditangguhkan terurut `suspended_at DESC, id
ASC` agar UI dapat menampilkan dan melanjutkan kartu tanpa jalan buntu.

## 5. Dokumentasi Interaktif

| Path | Isi |
| --- | --- |
| `GET /docs` | Swagger UI |
| `GET /docs/openapi.json` | Dokumen OpenAPI 3.1 |

Dokumen dibangkitkan dari anotasi `#[utoipa::path]`; handler baru wajib
didaftarkan di `#[openapi(paths(...))]` pada `apps/api-server/src/openapi.rs`.
Test `api_surface.rs` memeriksa dokumen memuat seluruh route yang di-mount;
route yang ter-mount tetapi tidak tercantum hilang dari kontrak.

## 6. Endpoint yang Belum Ada

Sengaja tidak di-mount sehingga menghasilkan `404`, bukan data palsu:

- Admin/CMS, endpoint mobile native, dan CRUD kosakata manual/impor.
- Upload media/S3 dan penilaian pengucapan (speech provider).
- Antrean/retry pengiriman email dan rate limiter berbasis Redis/Valkey
  (saat ini pengiriman sinkron dan rate limit memakai PostgreSQL).

Status: **belum diimplementasikan**. Lihat `AGENTS.md` §13.

## 7. Dependency

- `axum` 0.8.9 — routing dan ekstraktor.
- `tower-http` 0.6 — lapisan CORS dari `CORS_ALLOWED_ORIGINS`.
- `utoipa` 5.5.0 + `utoipa-swagger-ui` 9 — skema dan UI.
- `sqlx` 0.9.1 — seluruh adapter PostgreSQL (`PgUserRepository`,
  `PgSessionStore`, `PgLearningRepository`, `PgProfileRepository`,
  `PgReviewRepository`, `PgRateLimiter`) dan readiness probe.
- `lettre` 0.11 (Tokio + rustls) — pengiriman SMTP.
- `chrono-tz` 0.10 — validasi & konversi IANA timezone.
- `uuid` 1.x (`v7`) dan `chrono` 0.4 — id dan waktu UTC.

## 8. Security Consideration

- Stack trace, pesan SQL, dan error internal **tidak** pernah diserialisasi ke
  respons; `AppError::Internal` dipetakan ke `internal_error` dan hanya dicatat
  ke log (`error.rs`).
- Kunci jawaban hanya dibaca repository untuk grading; DTO publik tidak memiliki
  field kebenaran sebelum attempt dinilai. Test integrasi memeriksa bentuk
  respons, bukan hanya niat.
- XP, streak, completion, kuota review, jadwal SM-2, dan status suspend tidak
  pernah diterima dari client; semuanya dihitung server dari data tersimpan.
- Token verifikasi/reset/sesi hanya disimpan sebagai hash SHA-256; token reset
  sekali pakai; reset password mencabut seluruh sesi.
- Anti-enumeration pada kirim ulang verifikasi/lupa password; identifier rate
  limit di-hash; header `Retry-After` mengungkap waktu tunggu tanpa detail akun.
- Error validasi tidak membocorkan stack/SQL; pesan field-only.
- Swagger UI terbuka di semua environment; sebelum produksi, `/docs` harus
  dimatikan atau dibatasi lewat konfigurasi.

## 9. Acceptance Criteria

- [x] Setiap endpoint di §4 dapat dipanggil dan lulus test (`api_surface.rs`,
  `auth_db.rs`, `learning_db.rs`, `account_review_db.rs`).
- [x] `GET /health/ready` menjawab `503` tanpa `DATABASE_URL`.
- [x] Setiap route ter-mount tercantum di `/docs/openapi.json`.
- [x] Verifikasi email, kirim ulang, lupa/reset password, ganti password, dan
  rate limit/lockout dengan `Retry-After` terbukti di PostgreSQL nyata.
- [x] Profil/preferensi tervalidasi dan tersimpan; timezone memengaruhi batas
  hari lokal XP/streak/review.
- [x] Attempt yang lulus menghasilkan skor, completion, XP, dan kartu review;
  attempt gagal tidak membuat kartu.
- [x] Retry attempt tidak menggandakan XP first-completion maupun kartu review.
- [x] Respons lesson tidak memuat kunci jawaban; `match_pairs`/`order_tokens`
  dinilai server dan kuncinya baru dikirim setelah grading.
- [x] Bahasa Arab tersedia sebagai bahasa RTL (`text_direction = rtl`);
  `LessonView`, blok teks, dan kartu review memuat `illustration_key`;
  blok `vocabulary_list` mengembalikan item kosakata terstruktur tanpa N+1.
- [x] Due/suspended/grade/suspend/resume review menghormati kepemilikan kartu,
  kuota harian, status suspend, dan jadwal due.
- [ ] `/docs` dapat dinonaktifkan lewat konfigurasi (belum ada; lihat §8).

## 10. Referensi

- Axum 0.8 — <https://docs.rs/axum/0.8.9/axum/>
- tower-http — <https://docs.rs/tower-http/0.6/>
- utoipa 5 — <https://docs.rs/utoipa/5.5.0/utoipa/>
- SQLx 0.9 — <https://docs.rs/sqlx/0.9.1/sqlx/>
- lettre 0.11 — <https://docs.rs/lettre/0.11/lettre/>
- chrono-tz 0.10 — <https://docs.rs/chrono-tz/0.10/chrono_tz/>
- HTTP Problem Details — RFC 9457.
- Keputusan terkait — [ADR-0009](../adr/0009-account-review-exercises.md),
  [ADR-0010](../adr/0010-illustrations-rtl-content.md).
