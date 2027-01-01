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
| Endpoint yang ter-mount dan lulus `api_surface.rs`, `auth_db.rs`, `learning_db.rs` | Endpoint admin, review/SRS, vocabulary, mobile (belum ada) |
| Format error HTTP Problem Details | Skema database (lihat `docs/03-database/`) |
| Kontrak katalog, lesson attempt, dan progress | Webhook/pembayaran (di luar MVP) |

**Base URL:** `http://<host>:<port>` — tidak ada prefix global selain `/api/v1`
untuk endpoint bisnis; probe dan metadata berada di root.

## 3. Konvensi Umum

- Konten: `application/json`.
- Waktu: RFC 3339 dengan offset UTC (`2026-12-08T13:47:56.357176100+00:00`).
- Error: HTTP Problem Details (`code`, `title`, `status`, `detail`, `errors?`,
  `request_id?`). Implementasi: `apps/api-server/src/error.rs`.
- Format string mengikuti implementasi saat ini (`code`, bukan `type`); bila
  kebutuhan RFC 9457 `type` URI muncul, keduanya dipetakan di satu tempat.
- Versi API: prefix path `/api/v1`. Probe sistem sengaja tidak berversi.
- CORS: origin dari `CORS_ALLOWED_ORIGINS` (default `localhost`/`127.0.0.1`
  port 8080 dan 8081). Kredensial dikirim sebagai header bearer, bukan cookie.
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
| `POST` | `/api/v1/auth/register` | `{email, password, display_name}` | `201` `UserView` (status `pending_verification`) | `409` email terdaftar, `422` validasi |
| `POST` | `/api/v1/auth/login` | `{email, password, device_label?}` | `200` `TokenPair` | `401` kredensial salah, `403` email belum verifikasi / akun ditangguhkan, `429` akun terkunci |
| `POST` | `/api/v1/auth/refresh` | `{refresh_token}` | `200` `TokenPair` (dirotasi) | `401` token tidak valid/kadaluarsa/dipakai ulang |
| `POST` | `/api/v1/auth/logout` | `{refresh_token}` | `204` | `401` refresh token tidak valid |
| `GET` | `/api/v1/auth/me` | header `Authorization: Bearer <access_token>` | `200` `UserView` | `401` sesi tidak valid |

Aturan yang ditegakkan: password minimal 12 karakter; lockout setelah
`AUTH_MAX_LOGIN_ATTEMPTS` gagal selama `AUTH_LOGIN_LOCKOUT_SECONDS`; refresh
token diputar tiap pemakaian dan pemakaian ulang token lama mencabut seluruh
keluarga token; logout mencabut sesi sisi server sehingga access token lama
langsung mati. Token disimpan hanya sebagai hash SHA-256.

### 4.6 Katalog (`/api/v1/languages`, `/api/v1/courses`)

Publik (tanpa token). Bila request membawa token yang valid, `CourseView`
menyertakan status pendaftaran pengguna; token tidak valid diperlakukan sebagai
anonim pada endpoint baca ini.

| Method | Path | Query | Sukses | Error |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/languages` | `page`, `page_size` | `200` `Page<LanguageView>` | `422` paginasi tidak valid |
| `GET` | `/api/v1/courses` | `language_id?`, `page`, `page_size` | `200` `Page<CourseView>` | `422` paginasi tidak valid |
| `GET` | `/api/v1/courses/{course_id}` | — | `200` `CourseDetailView` (unit + lesson, flag `completed`) | `404` kursus tidak ada/tidak terbit |

`CourseView.lesson_count` hanya menghitung lesson `published`; kursus yang belum
terbit tidak pernah muncul.

### 4.7 Lesson (`/api/v1/lessons/{lesson_id}`)

| Method | Path | Sukses | Error |
| --- | --- | --- | --- |
| `GET` | `/api/v1/lessons/{lesson_id}` | `200` `LessonView` (blok teks + exercise + opsi) | `404` lesson tidak ada/tidak terbit |

`LessonView` **tidak pernah** memuat `is_correct`, `correct_option`, atau kunci
jawaban lain; kebenaran hanya dikirim setelah attempt dinilai. Ditegakkan oleh
`learning_db.rs` (`catalog_is_public_and_never_exposes_answer_keys`).

### 4.8 Enroll, attempt, dan progress (butuh sesi)

| Method | Path | Body | Sukses | Error |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/courses/{course_id}/enroll` | — | `200` `EnrollmentView` (idempoten; yang sudah ada dikembalikan) | `401`, `404` kursus tidak terbit |
| `POST` | `/api/v1/lessons/{lesson_id}/attempts` | `{answers:[{exercise_id, selected_option_id?, text?}]}` | `200` `AttemptResultView` | `401`, `404`, `409` belum enroll, `422` jawaban tidak dikenal/duplikat |
| `GET` | `/api/v1/me/enrollments` | — | `200` `Page<EnrollmentView>` | `401` |
| `GET` | `/api/v1/me/progress` | — | `200` `MyProgressView` (XP, level, streak, XP hari ini) | `401` |

Aturan penilaian dan XP (PRD §8, dapat dikonfigurasi lewat `LEARNING_*`):

- Jawaban benar = 1 XP per exercise; bonus selesai lesson = 10 XP; lesson
  sempurna = +5 XP; penyelesaian pertama = +10 XP (tidak diulang).
- Lulus lesson = skor ≥ 70%. Attempt gagal tetap dicatat, tanpa bonus.
- XP masuk lewat ledger append-only `xp_transactions` dengan `idempotency_key`;
  total (`user_xp_totals`) adalah agregat turunan.
- Streak bertambah sekali per hari kalender (UTC sampai zona waktu pengguna
  tersedia) ketika XP hari itu mencapai `LEARNING_DAILY_GOAL_XP`.
- Seluruh tulisan attempt + jawaban + completion + XP + streak terjadi dalam
  satu transaksi.

## 5. Dokumentasi Interaktif

| Path | Isi |
| --- | --- |
| `GET /docs` | Swagger UI |
| `GET /docs/openapi.json` | Dokumen OpenAPI 3.1 |

Dokumen dibangkitkan dari anotasi `#[utoipa::path]`; handler baru wajib
didaftarkan di `#[openapi(paths(...))]` pada `apps/api-server/src/openapi.rs`.
Test `api_surface.rs` memeriksa dokumen memuat route inti; route yang ter-mount
tetapi tidak tercantum hilang dari kontrak.

## 6. Endpoint yang Belum Ada

Sengaja tidak di-mount sehingga menghasilkan `404`, bukan data palsu:

- Admin CMS, review/SRS, vocabulary, dan seluruh endpoint mobile.
- Verifikasi email (pengiriman SMTP belum tersambung) dan reset password.
- Rate limiting login berbasis Redis/Valkey.

Status: **belum diimplementasikan**. Lihat `AGENTS.md` §13.

## 7. Dependency

- `axum` 0.8.9 — routing dan ekstraktor.
- `tower-http` 0.6 — lapisan CORS dari `CORS_ALLOWED_ORIGINS`.
- `utoipa` 5.5.0 + `utoipa-swagger-ui` 9 — skema dan UI.
- `sqlx` 0.9.1 — seluruh adapter PostgreSQL (`PgUserRepository`,
  `PgSessionStore`, `PgLearningRepository`) dan readiness probe.

## 8. Security Consideration

- Stack trace, pesan SQL, dan error internal **tidak** pernah diserialisasi ke
  respons; `AppError::Internal` dipetakan ke `internal_error` dan hanya dicatat
  ke log (`error.rs`).
- Kunci jawaban hanya dibaca repository untuk grading; DTO publik tidak memiliki
  field kebenaran. Test integrasi memeriksa bentuk respons, bukan hanya niat.
- XP, streak, dan status completion tidak pernah diterima dari client; nilainya
  dihitung dari attempt yang tersimpan.
- Swagger UI terbuka di semua environment; sebelum produksi, `/docs` harus
  dimatikan atau dibatasi lewat konfigurasi.

## 9. Acceptance Criteria

- [x] Setiap endpoint di §4 dapat dipanggil dan lulus test di `api_surface.rs`.
- [x] `GET /health/ready` menjawab `503` tanpa `DATABASE_URL`.
- [x] Setiap route ter-mount tercantum di `/docs/openapi.json`.
- [x] Attempt yang lulus menghasilkan skor, completion, dan XP yang benar
  (`learning_db.rs`).
- [x] Retry attempt tidak menggandakan XP first-completion (`learning_db.rs`).
- [x] Respons lesson tidak memuat kunci jawaban (`learning_db.rs`).
- [ ] `/docs` dapat dinonaktifkan lewat konfigurasi (belum ada; lihat §8).

## 10. Referensi

- Axum 0.8 — <https://docs.rs/axum/0.8.9/axum/>
- tower-http — <https://docs.rs/tower-http/0.6/>
- utoipa 5 — <https://docs.rs/utoipa/5.5.0/utoipa/>
- HTTP Problem Details — RFC 9457.
