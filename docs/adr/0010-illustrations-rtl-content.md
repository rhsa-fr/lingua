# ADR-0010 — Bahasa Arab RTL, Kosakata Terstruktur, dan Ilustrasi Pembelajaran

| Field | Nilai |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2027-01-02 |
| **Deciders** | Lead produk / arsitek proyek |
| **Supersedes** | — |
| **Superseded by** | — |
| **Melengkapi** | ADR-0002 (Next.js web learner), ADR-0008 (HeroUI v3/Playful Clay), ADR-0009 (akun/review/latihan) |

## Context

Setelah vertical slice akun, review SM-2, dan tipe latihan baru selesai, tiga
kebutuhan learner belum terpenuhi:

1. **Baru ada dua bahasa (Jepang, Korea) dan Korea baru punya satu pelajaran.**
   Skema `languages` sudah mendukung `text_direction IN ('ltr', 'rtl')`, tetapi
   belum ada bahasa RTL yang benar-benar diuji. Menambah Bahasa Arab membuktikan
   dukungan RTL dari database sampai UI.
2. **Blok `vocabulary_list` hanya mengirim teks datar.** `lesson_blocks.payload`
   menyimpan `entry_ids`, tetapi `LessonBlockView` lama hanya mengekspos `text`
   dan `block_type`. Akibatnya frontend tidak bisa merender kartu kosakata
   terstruktur (istilah, bacaan, romanisasi, arti, contoh) tanpa query tambahan
   atau data dummy. Kartu review juga belum membawa arah teks atau ilustrasi.
3. **Pembelajaran masih didominasi teks.** Belum ada ilustrasi visual untuk
   kosakata/catatan, umpan balik gerak, atau bantuan pengucapan; pembelajar hanya
   membaca teks. Aset gambar eksternal tidak diinginkan karena hotlink, lisensi,
   dan ukuran repo.

Constraint tetap: Rust/Axum + PostgreSQL 17 + SQLx, modular monolith, kontrak
DTO di `crates/api-contracts` dicerminkan di `apps/web/src/lib/types.ts`,
migration append-only, tidak ada UI palsu/tombol mati, aksesibilitas dan
`prefers-reduced-motion` dihormati, dan sumber materi harus tercatat lisensinya.

## Decision

1. **Konten:** tambahkan bahasa Arab (`id ...0003`, kode `ar`, nama asli
   `العربية`, script `arab`, `text_direction = 'rtl'`, `sort_order = 2`) dengan
   jalur, kursus `arabic-a1`, 2 unit, dan 4 pelajaran. Lengkapi kursus Korea
   menjadi 4 pelajaran (tambah unit "Angka & Sopan Santun" dan 3 pelajaran).
   Total menjadi 3 bahasa, 3 kursus, 11 pelajaran. Semua ditambahkan lewat seed
   dev yang idempoten; migration konten yang sudah ada tidak diedit.
2. **Skema:** migration baru `0005_lesson_illustrations.sql` menambahkan kolom
   nullable `vocabulary_entries.illustration_key text` dengan CHECK kebab-case
   (1–64 karakter). Blok pelajaran menyimpan `illustration_key` opsional di
   `payload` JSONB (tanpa perubahan DDL karena payload sudah JSONB). Tidak ada
   tabel baru, tidak ada binary gambar.
3. **Kontrak API:**
   - `LessonBlockView` mendapat `illustration_key: Option<String>` dan
     `vocabulary: Vec<VocabularyItemView>` (terisi untuk blok `vocabulary_list`);
   - tipe baru `VocabularyItemView` (id, term, reading, romanization,
     part_of_speech, definition, definition_locale, example_sentence,
     example_translation, illustration_key);
   - `LessonView` mendapat `language_code` dan `text_direction`;
   - `ReviewCardView` mendapat `illustration_key` dan `text_direction`.
   Repository `PgLearningRepository::lesson_content` melakukan join `languages`
   dan memuat semua `vocabulary_entries` yang direferensikan blok dalam satu
   query batch (`WHERE id = ANY($1)`), lalu memasangnya sesuai urutan
   `entry_ids` — tanpa N+1. `PgReviewRepository` menambah kolom `illustration_key`
   dan `text_direction` pada query kartu.
4. **Frontend:**
   - Komponen `LessonIllustration` meresolusikan `illustration_key` ke katalog
     SVG inline orisinal (~19 scene + 5 varian angka) di
     `apps/web/src/components/illustration.tsx`, dengan fallback berbasis kata
     kunci/ bahasa untuk blok lama yang belum punya kunci.
   - `VocabularyShowcase` merender kartu kosakata terstruktur dengan animasi
     masuk `motion/react` yang menghormati `useReducedMotion`.
   - `SpeakButton` memakai Web Speech API di perangkat; tombol hanya dirender
     bila browser mendukung (`useSyncExternalStore`), sehingga tidak ada kontrol
     mati. Tidak ada audio yang diunduh/diunggah.
   - Arah teks target memakai `dir`/`lang` dari `language_code`/`text_direction`
     (termasuk RTL Arab) pada kartu kosakata, kartu review, opsi/token latihan;
     `format.ts` mendapat metadata bahasa Arab dan helper arah/locale suara.
   - Layout, ilustrasi, tombol Dengarkan, dan animasi ditambahkan ke lesson
     player, halaman hasil, serta antrean review (termasuk kartu ditangguhkan).
5. **Sumber materi:** buat `docs/07-learning-engine/content-sources.md` yang
   mencatat URL, lisensi terverifikasi (Wikivoyage/Wikibooks/Wiktionary CC
   BY-SA 4.0; Tatoeba CC BY 2.0 FR), dan batas penggunaan. Materi seed ditulis
   asli oleh proyek dan dicek silang ke sumber; belum ada impor dataset.

## Consequences

**Positif**

- Bahasa Arab RTL teruji ujung ke ujung (seed → query → DTO → UI `dir`/`lang`).
- Frontend tidak perlu query DB atau data dummy untuk kosakata; satu panggilan
  `GET /api/v1/lessons/{id}` sudah membawa blok teks, ilustrasi, dan kartu
  kosakata terstruktur.
- Review cards dan pelajaran memakai kunci ilustrasi yang sama sehingga tampilan
  konsisten; tidak ada aset eksternal/hotlink.
- Tombol suara jujur: hanya muncul bila perangkat mendukung; kegagalan suara
  memberi pesan, bukan diam.
- Lisensi sumber terdokumentasi dan bisa diaudit.

**Trade-off / risiko**

- Katalog SVG perlu dirawat bila menambah kosakata baru; kunci tak dikenal
  jatuh ke fallback kata kunci sehingga tidak pernah kosong, tetapi bisa kurang
  spesifik.
- Kualitas suara Web Speech API bergantung pada suara yang terpasang di
  perangkat/browser pembelajar (terutama `ar-SA`); karena itu tombol bersifat
  bantuan opsional, bukan penilaian.
- Blok lama (`601`–`607`) tidak bisa diubah karena trigger append-only; blok teks
  lama mengandalkan fallback ilustrasi, sedangkan blok kosakata lama tetap
  mendapat kartu terstruktur karena `entry_ids` dan backfill `illustration_key`
  pada `vocabulary_entries` (tabel mutable).
- Menambah bahasa dengan script RTL lain nanti perlu memeriksa kembali layout
  campuran teks Indonesia + target; helper arah sudah dipusatkan di `format.ts`.
- Latihan isian menerima beberapa variasi romanisasi; variasi di luar daftar
  `accepted_texts` tetap dinilai salah sampai ditambahkan.

## Verification

- Migration `0005` dijalankan lewat `sqlx::migrate!` pada PostgreSQL 17 nyata.
- Test integrasi `learning_db.rs` memverifikasi: 3 bahasa termasuk `ar` dengan
  `text_direction = rtl`; kursus Arab 2 unit/4 pelajaran & Korea 2 unit/4
  pelajaran; pelajaran Arab mengembalikan `language_code = ar`,
  `text_direction = rtl`, blok teks + blok kosakata dengan 5 item terstruktur
  dan `illustration_key`; pelajaran Jepang lama ikut mendapat kartu kosakata
  terstruktur; kunci jawaban tidak bocor.
- Test `account_review_db.rs` memverifikasi kartu review membawa
  `text_direction` dan `illustration_key` tanpa mengubah alur SM-2.
- `api_surface.rs` memverifikasi skema `VocabularyItemView`, `LessonBlockView`,
  dan `ReviewCardView` terdaftar di OpenAPI.
- QA wajib: `cargo fmt --all -- --check`, `cargo check --workspace`,
  `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` (dengan `TEST_DATABASE_URL`), serta
  `npm run lint`, `npm run typecheck`, `npm run build` di `apps/web`.

## Addendum 2027-01-02 — copy & QA browser

- Copy UI di luar konten pelajaran ditulis ulang ke bahasa Indonesia sehari-hari
  tanpa istilah developer (glossary di `docs/05-frontend/web-architecture.md`);
  konten RTL/kosakata di seed tidak diubah.
- QA browser otomatis Playwright (7 test) memverifikasi lesson Arab RTL
  (`match_pairs`/`order_tokens`), lesson Jepang empat tipe latihan pada 320px,
  lesson Korea, halaman kosakata, copy tanpa jargon, reduced-motion, dan tidak ada
  overflow horizontal pada 320/390/desktop; unit/komponen Vitest 32 test juga
  lulus. E2E belum masuk CI (butuh API + DB + seed dev).
