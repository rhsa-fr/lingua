# Desain Database Lingua — PostgreSQL 17

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/03-database/database-design.md` |
| Versi | 1.3 (revisi implementasi akun, kosakata & review, ilustrasi & konten Arab, 2027-01-01) |
| Tanggal | 2026-12-08 (Asia/Jakarta); direvisi 2027-01-01 dan 2027-01-02 |
| Cakupan | Skema relasional, tipe, constraint, foreign key, index, kebijakan JSONB |
| Database | PostgreSQL 17 |
| Akses data | SQLx 0.9.1 (`sqlx::query`, `sqlx::migrate!`) |
| Status | **Konsep + implementasi bertahap** — migration `0001`–`0005` ada di `migrations/`; tabel di luar §17 belum dimigrasi |
| Dokumen terkait | [`entity-relationship.md`](./entity-relationship.md) · [`database-indexing.md`](./database-indexing.md) · [`database-migrations.md`](./database-migrations.md) · [`seed-data.md`](./seed-data.md) · [`../adr/0009-account-review-exercises.md`](../adr/0009-account-review-exercises.md) · [`../adr/0010-illustrations-rtl-content.md`](../adr/0010-illustrations-rtl-content.md) |

> **Pernyataan status.** DDL di dokumen ini adalah **spesifikasi konseptual**.
> Implementasi nyata ada di `migrations/0001_identity.sql`–`0005_lesson_illustrations.sql`
> dan dijalankan otomatis oleh `sqlx::migrate!` saat startup/test. Bagian **§17**
> mencatat tabel yang sudah dimigrasi beserta deviasi dari draf (lihat juga
> [ADR-0009](../adr/0009-account-review-exercises.md)); tabel yang belum ada di §17
> tetap rencana dan tidak boleh diklaim sudah terpasang.

---

## 1. Tujuan

Dokumen ini menetapkan model data Lingua secara lengkap dan dapat diverifikasi sebelum
satu baris kode repository Rust ditulis. Tujuannya:

1. Menjadi **satu sumber kebenaran** untuk nama tabel, kolom, tipe, dan constraint.
2. Mengunci keputusan yang mahal diubah setelah ada data produksi: strategi primary key,
   penanganan waktu, kebijakan soft delete, kebijakan JSONB, dan model versioning konten.
3. Mencegah manipulasi data yang berdampak pada hak pengguna (XP, progres, streak) dengan
   memindahkan otoritas ke database — bukan ke payload client.
4. Menyediakan dasar bagi [`entity-relationship.md`](./entity-relationship.md),
   [`database-indexing.md`](./database-indexing.md), dan
   [`seed-data.md`](./seed-data.md) tanpa kemungkinan divergensi nama.

## 2. Ruang Lingkup

**Termasuk:** 57 tabel aplikasi dalam 9 domain, tipe data, primary key, foreign key
beserta `ON DELETE`, constraint `NOT NULL`/`UNIQUE`/`CHECK`, index awal, kebijakan trigger,
dan kebijakan JSONB.

**Tidak termasuk:** data seed konkret (dibahas di `seed-data.md`), rencana migrasi bertahap
(`database-migrations.md`), estimasi kapasitas/benchmark, konfigurasi server PostgreSQL
(`postgresql.conf`, tuning), dan detail kontrak API per endpoint.

---

## 3. Prinsip Desain

Prinsip diturunkan dari `AGENTS.md` §8 dan diperluas menjadi aturan yang dapat diperiksa.

| No | Prinsip | Implementasi konkret di skema |
| --- | --- | --- |
| P-01 | Primary key `UUID` untuk entitas utama | Semua PK `uuid`; strategi pada §4.1 |
| P-02 | Waktu selalu `TIMESTAMPTZ` UTC | Semua kolom waktu `timestamptz`; `time zone` database dikunci UTC (§4.2) |
| P-03 | `created_at` wajib | `created_at timestamptz NOT NULL DEFAULT now()` di **setiap** tabel |
| P-04 | `updated_at` bila relevan | + trigger `set_updated_at()`; tidak ada di tabel append-only (§4.3) |
| P-05 | `snake_case`, tabel plural | `lesson_attempts`, bukan `LessonAttempt` / `lesson_attempt` |
| P-06 | FK wajib `ON DELETE` eksplisit | Tidak ada FK tanpa klausa; matriks di §4.4 |
| P-07 | Constraint di database | `NOT NULL` + `UNIQUE` + `CHECK`; aplikasi hanya menambah validasi yang butuh konteks |
| P-08 | Index untuk setiap FK | Setiap kolom FK yang dipakai untuk join/filter punya index (§8 ringkas) |
| P-09 | Soft delete pakai partial index | `WHERE deleted_at IS NULL` pada index unik dan index pembacaan |
| P-10 | JSONB hanya untuk data fleksibel | `payload_*`/`config`/`criteria` dengan `*_schema_version` wajib (§5) |
| P-11 | Server authoritative untuk XP | Ledger `xp_transactions` append-only + `idempotency_key` UNIQUE (§6) |
| P-12 | Riwayat tidak rusak oleh perubahan konten | `lesson_versions` immutable; attempt merujuk versi (§7) |
| P-13 | Idempoten untuk klien offline | `client_events.event_id` sebagai PK + status pengolahan (§6.4) |
| P-14 | Tidak ada ekuivalensi framework level | Tidak ada tabel pemetaan CEFR↔JLPT↔TOPIK↔HSK (§9) |

### 3.1 Konvensi penamaan objek

| Objek | Pola | Contoh |
| --- | --- | --- |
| Tabel | `snake_case` plural | `lesson_attempts` |
| Kolom | `snake_case` | `submitted_at` |
| Primary key constraint | `pk_<tabel>` (default bawaan PG bila tidak diberi nama) | `pk_lesson_attempts` |
| Foreign key | `fk_<tabel>__<kolom>` | `fk_lessons__unit_id` |
| Unique constraint | `uq_<tabel>__<kolom>` | `uq_users__email_normalized` |
| Check constraint | `ck_<tabel>__<nama>` | `ck_xp_transactions__amount_nonzero` |
| Index (non-constraint) | `ix_<tabel>__<kolom>` / `ux_` untuk unik | `ix_lesson_attempts__user_id_started_at` |
| Function | `snake_case` | `set_updated_at()`, `prevent_mutation()` |

### 3.2 Strategi tipe

| Kebutuhan | Tipe dipakai | Alasan |
| --- | --- | --- |
| Identifier | `uuid` | Lihat §4.1 |
| Teks pendek/panjang | `text` | PostgreSQL tidak mempercepat `varchar(n)`; batas ditegakkan `CHECK` |
| Uang | `integer` (sen) + `char(3)` | Hindari floating point; mata uang eksplisit |
| Persentase | `integer` basis poin 0–10000 | Presisi 0,01% tanpa `numeric` yang mahal untuk aggregation |
| Rasio (ease factor) | `numeric(4,2)` | Butuh presisi desimal deterministik untuk SM-2 |
| Status/enum | `text` + `CHECK` | Lihat §3.3 |
| Waktu | `timestamptz` | Lihat §4.2 |
| Tanggal lokal (streak) | `date` | Konsep kalender pengguna, bukan instan waktu |
| Objek fleksibel | `jsonb` | Lihat §5 |
| Hash token | `bytea` | Biner, bukan base64/hex agar tidak ambigu |
| JSON checksum | `bytea` | SHA-256 |

### 3.3 Enum: `text` + `CHECK`, bukan tipe `ENUM`

**Keputusan:** seluruh nilai terbatas (status, tipe, alasan) memakai `text` dengan
`CHECK (kolom IN (...))`, bukan `CREATE TYPE ... AS ENUM`.

**Alasan:**

1. `ALTER TYPE ... ADD VALUE` tidak dapat dijalankan di dalam blok transaksi pada
   PostgreSQL 17, sehingga menyulitkan migration yang atomik.
2. Menghapus/mengganti nilai enum butuh pembuatan tipe baru dan rewrite kolom.
3. SQLx memetakan `text` ke `String`/tipe Rust apa adanya; enum PostgreSQL memerlukan
   `#[derive(sqlx::Type)]` khusus dan menyulitkan penambahan nilai.
4. `CHECK` mudah dilihat lewat `\d+` dan mudah diubah pada migration baru.

**Konsekuensi yang diterima:** validasi nilai terjadi saat baris ditulis (bukan saat tipe
didefinisikan); perubahan daftar nilai = migration baru yang menjatuhkan lalu menambah
constraint. Nilai yang dihapus dari `CHECK` harus dipastikan tidak ada di data lebih dulu.

---

## 4. Keputusan Struktural

### 4.1 Primary key: `uuid` versi 7 (time-ordered) — dipilih

**Keputusan:** seluruh primary key entitas memakai `uuid` **versi 7 (RFC 9562)**.

**Pembagian tanggung jawab pembuatan nilai:**

| Kondisi | Pembuat nilai |
| --- | --- |
| Baris dibuat server (mayoritas) | Aplikasi Rust: `uuid::Uuid::now_v7()` |
| Baris berasal dari klien (`client_events.event_id`) | Klien; server hanya memvalidasi |
| Baris teknis (join `role_permissions`, dll.) | PK komposit, tidak ada UUID |

Kolom PK **tidak diberi `DEFAULT`**. Nilai wajib datang dari aplikasi, sehingga lupa
mengisi ID gagal keras (`NOT NULL`) alih-alih diam-diam menghasilkan UUID acak yang
tidak terurut.

**Mengapa v7 dan bukan v4 (random)?**

`uuid` v7 menyusun 48 bit pertama dari timestamp milidetik, sehingga nilai baru
cenderung lebih besar dari nilai lama. Pada B-tree PostgreSQL, `uuid` v4 acak membuat
setiap insert menyentuh halaman acak di seluruh index → *page split* dan fragmentasi
tinggi pada tabel besar (`xp_transactions`, `audit_logs`, `exercise_attempts`,
`review_history`, `client_events`). v7 membuat insert bersifat *append-mostly* sehingga
halaman index terisi berurutan.

**Mengapa v7 dan bukan `bigint identity`?**

- API publik tidak membocorkan volume data (jumlah pengguna, jumlah attempt) seperti
  yang terjadi pada ID berurutan.
- Klien dapat membuat ID sendiri ketika offline (`client_events`, catatan lokal) tanpa
  menunggu server dan tanpa risiko tabrakan antar perangkat.
- Format ID seragam di seluruh entitas dan seluruh klien (web/admin/Android), termasuk
  untuk entitas yang dibuat klien.

**Mengapa tidak memakai `uuidv7()` milik PostgreSQL?**

Fungsi bawaan `uuidv7()` baru tersedia di **PostgreSQL 18**. PostgreSQL 17 hanya
menyediakan `gen_random_uuid()` (v4). Karena database dipin ke PostgreSQL 17, v7
**harus** dibuat di sisi aplikasi. Ini bukan pilihan gaya, melainkan konsekuensi versi.
Detail dan alternatif yang ditolak ada di ADR-0004.

**Batasan yang diakui (jujur):**

- Urutan UUID v7 **tidak** dipakai sebagai jaminan urutan bisnis. Dua instans API dengan
  jam sedikit berbeda dapat menghasilkan UUID yang tidak sepenuhnya monoton secara
  global. Untuk urutan yang mengikat, selalu pakai kolom `timestamptz` atau
  `client_sequence`, bukan PK.
- Pemeriksaan versi UUID tidak ditegakkan `CHECK` (mahal, dan `gen_random_uuid()` v4
  tetap valid untuk `client_events.event_id` yang berasal dari klien).
- `uuid` 16 byte lebih besar dari `bigint` 8 byte; pada skala saat ini tidak menjadi
  masalah, dan manfaat koordinasi klien/server dinilai lebih besar.

**Tabel append-only berskala besar** (`xp_transactions`, `audit_logs`, `client_events`,
`review_history`, `exercise_attempts`) tetap memakai UUID v7 dan mengandalkan index
komposit berbasis waktu untuk pemindaian rentang (`database-indexing.md` §6).

### 4.2 Waktu: `TIMESTAMPTZ` disimpan UTC

**Keputusan:** semua kolom waktu bertipe `timestamptz`. Tidak ada `timestamp without time
zone` di skema ini.

`timestamptz` di PostgreSQL **tidak** menyimpan zona waktu; ia menyimpan instan UTC dan
mengonversi saat ditampilkan berdasarkan `TimeZone` sesi. Karena itu, kunci UTC dilakukan
di tiga lapis:

```sql
-- Dijalankan pada database, bukan per sesi (bagian dari migration 0001).
ALTER DATABASE lingua SET timezone TO 'UTC';
ALTER DATABASE lingua_test SET timezone TO 'UTC';
```

```toml
# Lapis ketiga: server aplikasi (bukan bagian skema) mengunci sesi.
# DATABASE_URL tidak memuat parameter timezone; pool SQLx menjalankan
# `SET TIME ZONE 'UTC'` pada after_connect.
```

**Aturan turunan:**

1. `created_at timestamptz NOT NULL DEFAULT now()` di setiap tabel.
2. Aplikasi Rust mengirim `chrono::DateTime<Utc>` (fitur SQLx `chrono`), bukan string.
3. Konversi ke zona pengguna **hanya** di layer presentasi.
4. Streak dan goal memakai `date` karena konsepnya adalah hari kalender pengguna, bukan
   instan. Nilai `date` diselesaikan pada zona pengguna saat penulisan (lihat §10.5).

**Alasan tidak memakai `timestamp` biasa:** tanpa zona, tidak ada cara membedakan
`2026-12-08 10:00` di Jakarta dan di Tokyo; bug ini muncul saat pengguna berpindah zona
atau saat penjadwalan review lintas region.

### 4.3 `updated_at`: trigger database, bukan aplikasi — dipilih

**Keputusan:** `updated_at` diperbarui oleh trigger `BEFORE UPDATE` melalui satu fungsi
generik `set_updated_at()`, **bukan** oleh setiap query aplikasi.

```sql
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    -- Jangan sentuh baris yang isinya tidak berubah: menghindari "updated_at noise"
    -- pada UPDATE idempoten (mis. ON CONFLICT DO UPDATE tanpa perubahan nyata).
    IF NEW IS DISTINCT FROM OLD THEN
        NEW.updated_at := now();
    END IF;
    RETURN NEW;
END;
$$;
```

**Alasan:**

1. Invarian `updated_at >= created_at` tidak dapat dijamin bila tanggung jawab ada di
   aplikasi: satu jalur yang lupa mengisi (SQL manual, skrip admin, perbaikan data,
   worker background) akan menghasilkan nilai bohong.
2. Tidak menambah round-trip; trigger berjalan dalam transaksi yang sama.
3. Biaya overhead satu pemanggilan PL/pgSQL per UPDATE dapat diabaikan untuk beban OLTP
   platform pembelajaran ini.

**Alternatif yang ditolak:** menugaskan `updated_at` ke setiap `UPDATE` di repository
Rust. Ditolak karena tidak dapat ditegakkan, dan mudah terlewat pada operasi
`INSERT ... ON CONFLICT DO UPDATE`.

**Pengecualian:** tabel yang sifatnya *append-only* atau *immutable* tidak memiliki
`updated_at` sama sekali (`xp_transactions`, `review_history`, `lesson_versions`,
`lesson_blocks`, `exercises`, `exercise_options`, `content_reviews`, `audit_logs`,
`client_events`, `lesson_completions`). Menambahkan kolom itu justru mengundang
mutasi yang dilarang.

**Catatan teknis:** trigger menjalankan `NEW IS DISTINCT FROM OLD`, sehingga
`UPDATE ... SET status = status` tidak mengubah `updated_at`. Perilaku ini disengaja.

### 4.4 Matriks `ON DELETE`

Tidak ada foreign key tanpa klausa eksplisit. Aturan pemilihan:

| Kategori baris anak | `ON DELETE` | Alasan | Contoh |
| --- | --- | --- | --- |
| State milik pengguna, tak bermakna tanpanya | `CASCADE` | Penghapusan pengguna (jalur purge GDPR) harus tuntas | `user_profiles`, `sessions`, `review_cards`, `notifications` |
| Riwayat/ledger yang harus tetap dapat diaudit | `RESTRICT` | Database menolak penghapusan destruktif; pengguna di-soft-delete | `xp_transactions`, `payment_transactions`, `user_subscriptions`, `user_achievements`, `exercises`, `lesson_versions` |
| Rujukan yang boleh dilepas tanpa menghapus riwayat | `SET NULL` | Baris tetap valid walau referensi hilang | `avatar_media_id`, `cover_media_id`, `granted_by`, `actor_user_id`, `replaced_by_id` |
| Anak struktural dari induk konten | `CASCADE` | Menghapus draf memang menghapus isinya; tidak ada riwayat pengguna yang bergantung | `units` → `courses`, `lesson_blocks` → `lesson_versions` |
| Master data yang tidak boleh hilang | `RESTRICT` | Mencegah kursi kosong pada data referensi | `languages`, `level_frameworks`, `roles`, `achievements`, `subscription_plans` |

**Konsekuensi penting:** `lesson_versions` memakai `RESTRICT` terhadap `exercises` dan
`lesson_attempts`. Artinya, menghapus satu baris `lessons` yang sudah pernah dikerjakan
pengguna akan **gagal** di database. Ini perilaku yang diinginkan: konten yang punya
riwayat hanya boleh di-*archive* (`status = 'archived'`) atau di-soft-delete
(`deleted_at`), tidak dihapus keras.

**Kebijakan penghapusan pengguna.** `users.deleted_at` adalah mekanisme utama. Hard
`DELETE` hanya untuk pembersihan data uji atau permintaan penghapusan data (GDPR), dan
karena `xp_transactions.user_id` memakai `RESTRICT`, prosedurnya wajib lebih dulu
menganonimkan ledger (lihat §11.3), bukan mengandalkan `CASCADE`.

### 4.5 Soft delete

Hanya diterapkan pada entitas yang secara bisnis "ditarik dari peredaran" tetapi harus
tetap dapat dirujuk riwayat: `users`, `media_assets`, `learning_paths`, `courses`,
`units`, `lessons`, `vocabulary_entries`, `grammar_topics`.

Tabel transaksional (`lesson_attempts`, `xp_transactions`, `review_history`,
`client_events`) **tidak** memakai soft delete — baris seperti itu tidak pernah
"dihapus" oleh pengguna; ia hanya ditambahkan.

Konsekuensi index: setiap index pembacaan pada tabel ber-soft-delete memakai predikat
`WHERE deleted_at IS NULL`, dan index unik alami juga parsial. Contoh:

```sql
CREATE UNIQUE INDEX uq_users__email_normalized
    ON users (email_normalized)
    WHERE deleted_at IS NULL;
```

Konsekuensi produk yang disadari: email milik akun yang sudah di-soft-delete dapat
didaftarkan ulang. Ini keputusan sadar (pengguna yang menutup akun dan kembali lagi
tidak boleh terhalang), dan dicatat di §11.

---

## 5. Kebijakan JSONB

**Aturan:** JSONB hanya untuk data yang bentuknya benar-benar bervariasi, dan **setiap**
kolom `jsonb` wajib memenuhi empat syarat:

1. Berpasangan dengan kolom `<nama>_schema_version smallint NOT NULL CHECK (>= 1)`.
2. Divalidasi terhadap JSON Schema sebelum ditulis (validasi di layer application/
   infrastructure, bukan di komponen UI).
3. Tidak pernah menjadi satu-satunya tempat penyimpanan data yang perlu di-query,
   di-join, atau diberi constraint.
4. Memiliki `CHECK` struktural minimal di database, misalnya
   `CHECK (jsonb_typeof(payload) = 'object')`.

Daftar lengkap kolom JSONB beserta alasannya:

| Tabel | Kolom | `schema_version` | Alasan JSONB sah |
| --- | --- | --- | --- |
| `lesson_blocks` | `payload` | `payload_schema_version` | Bentuk blok berbeda per `block_type` (teks, dialog, audio, catatan grammar) |
| `exercises` | `config` | `config_schema_version` | Tiap tipe exercise punya konfigurasi berbeda (pasangan, token ordering, rentang audio) |
| `exercise_attempts` | `answer` | `answer_schema_version` | Jawaban mengikuti bentuk exercise; disimpan untuk audit/analitik |
| `lesson_versions` | `objectives` | `objectives_schema_version` | Daftar tujuan pembelajaran bebas, tidak di-join |
| `grammar_topics` | `examples` | `examples_schema_version` | Array contoh kalimat + terjemahan |
| `achievements` | `criteria` | `criteria_schema_version` | Aturan pemicu berbeda per achievement |
| `user_achievements` | `progress_snapshot` | `progress_snapshot_schema_version` | Bukti kondisi saat achievement terbuka |
| `leaderboard_snapshots` | `rows` | `rows_schema_version` | Read model top-N yang didenormalisasi (sengaja) |
| `notifications` | `payload` | `payload_schema_version` | Deep-link/argumen template berbeda per `kind` |
| `subscription_plans` | `features` | `features_schema_version` | Matriks fitur per paket, dievaluasi aplikasi |
| `payment_transactions` | `raw_payload` | `raw_payload_schema_version` | Respons mentah provider pembayaran (lihat §11.4) |
| `xp_transactions` | `metadata` | `metadata_schema_version` | Konteks tambahan ledger (mis. `unit_id`, `bucket`) |
| `audit_logs` | `metadata` | `metadata_schema_version` | Detail aksi admin yang bervariasi |
| `client_events` | `payload` | `payload_schema_version` | Event offline dari klien, bentuk berbeda per `event_type` |
| `content_revisions` | `payload` | `payload_schema_version` | **Draf** dokumen lesson sebelum dinormalisasi (§7.2) |

**Yang secara eksplisit DITOLAK menjadi JSONB:**

- Profil, preferensi, progres, XP, streak, jadwal review → kolom nyata, karena perlu
  di-query, dijumlahkan, diindeks, dan diberi constraint.
- Isi lesson yang **sudah terbit** → dinormalisasi ke `lesson_blocks` + `exercises` +
  `exercise_options`. JSONB hanya ada pada tahap draf.
- Daftar bahasa/level → tabel referensi.

`content_revisions.payload` adalah pengecualian yang perlu penjelasan: ia adalah format
kerja editor (dokumen utuh yang sedang disunting), **bukan** format penyajian. Saat
revisi disetujui, isinya diproyeksikan menjadi baris normal (`lesson_versions`,
`lesson_blocks`, `exercises`, `exercise_options`). Tidak ada kode pembacaan lesson
runtime yang boleh membaca `content_revisions`.

---

## 6. Otoritas Server: XP, Progres, dan Idempotensi

### 6.1 Prinsip

Client **tidak pernah** mengirim nilai XP final, skor final, atau tingkat penguasaan.
Client mengirim *fakta* (jawaban apa, berapa lama, event apa), server menghitung
konsekuensinya. Tiga mekanisme menegakkan ini:

1. Endpoint publik tidak memiliki field `xp`/`total_xp`/`level` yang dapat ditulis
   (kontrak ada di `docs/04-backend/api-reference.md`, desain tabel di sini).
2. Nilai XP hanya masuk database melalui `xp_transactions`, dan **hanya** service
   gamification yang berwenang menulis ke tabel itu.
3. Setiap penulisan ledger membawa `idempotency_key` yang unik; pengiriman ulang tidak
   menambah XP kedua kali.

### 6.2 `xp_transactions` sebagai ledger append-only

Ledger adalah **satu-satunya** sumber kebenaran XP. Total pengguna adalah agregat turunan,
bukan data primer.

```sql
CREATE TABLE xp_transactions (
    id                   uuid PRIMARY KEY,
    user_id              uuid NOT NULL,
    amount               integer NOT NULL,
    reason               text NOT NULL,
    source_type          text NOT NULL,
    source_id            uuid,
    idempotency_key      text NOT NULL,
    metadata             jsonb NOT NULL DEFAULT '{}'::jsonb,
    metadata_schema_version smallint NOT NULL DEFAULT 1,
    created_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_xp_transactions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uq_xp_transactions__idempotency_key
        UNIQUE (idempotency_key),
    CONSTRAINT ck_xp_transactions__amount_nonzero CHECK (amount <> 0),
    CONSTRAINT ck_xp_transactions__amount_range  CHECK (amount BETWEEN -10000 AND 10000),
    CONSTRAINT ck_xp_transactions__reason CHECK (reason IN (
        'lesson_completion', 'exercise_correct', 'review_completed',
        'daily_goal', 'streak_bonus', 'achievement_unlocked',
        'admin_adjustment', 'penalty', 'refund')),
    CONSTRAINT ck_xp_transactions__source_type CHECK (source_type IN (
        'lesson_attempt', 'exercise_attempt', 'lesson_completion',
        'review_history', 'user_achievement', 'admin', 'system')),
    CONSTRAINT ck_xp_transactions__idempotency_key_length
        CHECK (length(idempotency_key) BETWEEN 16 AND 200),
    CONSTRAINT ck_xp_transactions__source_id_required
        CHECK (source_id IS NOT NULL OR source_type IN ('admin', 'system')),
    CONSTRAINT ck_xp_transactions__metadata_object
        CHECK (jsonb_typeof(metadata) = 'object'),
    CONSTRAINT ck_xp_transactions__schema_version
        CHECK (metadata_schema_version >= 1)
);
```

**Mengapa `amount` boleh negatif?** Koreksi dan penalti harus tercatat sebagai baris
baru, bukan dengan mengubah baris lama. `CHECK (amount <> 0)` mencegah baris tanpa arti.
Batas ±10.000 mencegah kesalahan yang tidak wajar (mis. bug perhitungan yang menulis
satu juta XP); nilai ekstrem tetap mungkin, tetapi harus berupa beberapa baris.

**Mengapa `source_id` tanpa foreign key?** Kolom ini polimorfik (dapat menunjuk
`lesson_attempts`, `review_history`, atau `user_achievements`) sehingga tidak dapat
diberi satu FK tunggal. Ini keterbatasan yang **disadari**; integritasnya ditegakkan oleh
(a) `source_type` yang membatasi domain nilai, (b) penulisan hanya melalui satu service,
dan (c) `CHECK` yang mewajibkan `source_id` terisi kecuali untuk `admin`/`system`.
Alternatifnya — empat kolom FK terpisah yang semuanya nullable — ditolak karena membuat
constraint "tepat satu terisi" menjadi lebih rumit tanpa manfaat nyata.

**Append-only ditegakkan database, bukan hanya konvensi:**

```sql
CREATE OR REPLACE FUNCTION prevent_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION
        'Tabel % bersifat append-only: % ditolak', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE TRIGGER trg_xp_transactions__no_update
    BEFORE UPDATE ON xp_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE TRIGGER trg_xp_transactions__no_delete
    BEFORE DELETE ON xp_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_mutation();
```

Trigger yang sama dipasang pada `review_history`, `lesson_versions`, `lesson_blocks`,
`exercises`, `exercise_options`, `audit_logs`, `content_reviews`, dan
`lesson_completions`.

### 6.3 Agregat turunan

```sql
CREATE TABLE user_xp_totals (
    user_id            uuid PRIMARY KEY,
    total_xp           bigint NOT NULL DEFAULT 0,
    lifetime_earned    bigint NOT NULL DEFAULT 0,
    level              integer NOT NULL DEFAULT 1,
    last_transaction_at timestamptz,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_xp_totals__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_xp_totals__total_nonnegative CHECK (total_xp >= 0),
    CONSTRAINT ck_user_xp_totals__lifetime_nonnegative CHECK (lifetime_earned >= 0),
    CONSTRAINT ck_user_xp_totals__total_not_above_lifetime
        CHECK (total_xp <= lifetime_earned),
    CONSTRAINT ck_user_xp_totals__level_positive CHECK (level >= 1)
);
```

`total_xp` dapat turun (penalti/koreksi); `lifetime_earned` monoton naik dan tidak pernah
turun. `CHECK (total_xp <= lifetime_earned)` menangkap bug yang membuat total melebihi
jumlah yang pernah diperoleh.

**Aturan rekonsiliasi.** Agregat boleh dihitung ulang kapan pun:

```sql
-- Dipakai oleh job verifikasi, bukan oleh jalur baca.
SELECT user_id, sum(amount) AS recomputed
FROM xp_transactions
GROUP BY user_id;
```

Job rekonsiliasi harian membandingkan hasil ini dengan `user_xp_totals.total_xp` dan
menulis `audit_logs` bila berbeda lebih dari 0. Perbedaan **tidak** diperbaiki dengan
mengubah ledger.

### 6.4 Alur transaksi pemberian XP

```sql
-- Dijalankan dalam SATU transaksi database.
-- Nilai :amount dan :reason dihitung server dari hasil penilaian, tidak dari client.

INSERT INTO xp_transactions (
    id, user_id, amount, reason, source_type, source_id, idempotency_key, metadata
) VALUES (
    $1, $2, $3, $4, 'lesson_completion', $5, $6, $7
)
ON CONFLICT (idempotency_key) DO NOTHING          -- kunci idempotensi
RETURNING id;
```

- Jika `RETURNING` kosong → event ini sudah pernah diproses. Aplikasi **tidak** menambah
  agregat dan mengembalikan respons sukses yang sama (idempoten).
- Jika baris baru dibuat → lanjutkan:

```sql
UPDATE user_xp_totals
   SET total_xp        = total_xp + $1,
       lifetime_earned = lifetime_earned + GREATEST($1, 0),
       last_transaction_at = now()
 WHERE user_id = $2;
```

**Bentuk `idempotency_key`.** Kunci diturunkan server dari identifier yang sudah unik
global, bukan dari input bebas client:

| Sumber XP | Pola kunci |
| --- | --- |
| Penyelesaian lesson | `lesson_completion:<lesson_completion_id>` |
| Jawaban exercise | `exercise:<exercise_attempt_id>` |
| Sesi review | `review:<review_history_id>` |
| Achievement | `achievement:<user_achievement_id>` |
| Bonus streak harian | `streak:<user_id>:<YYYY-MM-DD>` |
| Penyesuaian admin | `admin:<audit_log_id>` |

Pola ini membuat `UNIQUE (idempotency_key)` global aman: setiap kunci memuat UUID yang
sudah unik, sehingga tidak ada dua pengguna yang dapat bertabrakan.

### 6.5 `client_events` — idempotensi dan audit sinkronisasi offline

```sql
CREATE TABLE client_events (
    event_id             uuid PRIMARY KEY,
    user_id              uuid NOT NULL,
    device_id            text NOT NULL,
    event_type           text NOT NULL,
    client_sequence      bigint,
    payload              jsonb NOT NULL,
    payload_schema_version smallint NOT NULL,
    occurred_at          timestamptz NOT NULL,
    received_at          timestamptz NOT NULL DEFAULT now(),
    processed_at         timestamptz,
    processing_status    text NOT NULL DEFAULT 'pending',
    processing_error     text,
    created_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_client_events__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_client_events__event_type CHECK (event_type IN (
        'lesson_started', 'exercise_answered', 'lesson_submitted',
        'review_graded', 'vocabulary_added', 'goal_updated', 'session_ping')),
    CONSTRAINT ck_client_events__status CHECK (processing_status IN (
        'pending', 'processed', 'rejected', 'duplicate')),
    CONSTRAINT ck_client_events__payload_object
        CHECK (jsonb_typeof(payload) = 'object'),
    CONSTRAINT ck_client_events__schema_version
        CHECK (payload_schema_version >= 1),
    CONSTRAINT ck_client_events__sequence_nonnegative
        CHECK (client_sequence IS NULL OR client_sequence >= 0),
    CONSTRAINT ck_client_events__processed_has_timestamp
        CHECK (processing_status <> 'processed' OR processed_at IS NOT NULL)
);
```

Sifat penting:

1. **`event_id` adalah PK.** Pengiriman ulang event yang sama gagal pada constraint PK,
   bukan menghasilkan baris duplikat. Inilah idempotensi tingkat database.
2. **`occurred_at` tidak dipercaya.** Jam perangkat dapat salah atau dimanipulasi.
   Urutan pemrosesan memakai `received_at` (jam server). `occurred_at` hanya untuk
   analitik dan tidak pernah dipakai sebagai pembanding otorisasi.
3. **Payload dilarang memuat nilai turunan.** JSON Schema tiap `event_type` **tidak
   memiliki** field `xp`, `score`, `total_xp`, `level`, atau `streak`. Bila klien
   mengirimkannya, field tersebut dibuang dan event dicatat dengan status `rejected`
   beserta `processing_error`. Server menghitung ulang dari fakta mentah.
4. **Baris dipertahankan setelah diproses.** `player_id`/`event_id` inilah yang mencegah
   double-count saat klien mengulang unggahan berhari-hari kemudian.

---

## 7. Versioning Konten

### 7.1 Masalah yang dicegah

Seorang pengguna menyelesaikan lesson v3 dan mendapat XP berdasarkan 10 exercise. Editor
kemudian mengubah lesson menjadi 12 exercise dan memindahkan satu jawaban benar. Tanpa
versioning:

- Riwayat "apa yang dikerjakan pengguna" menjadi bohong (jumlah exercise berbeda).
- Perhitungan ulang skor tidak mungkin dilakukan.
- Sengketa ("saya menjawab X") tidak dapat diverifikasi.

### 7.2 Dua lapis yang dipisahkan

| Lapis | Tabel | Sifat | Fungsi |
| --- | --- | --- | --- |
| Draf/penyuntingan | `content_revisions` (+ `content_reviews`) | **Mutabel** sampai disetujui | Tempat editor bekerja; boleh berubah berkali-kali |
| Terbit | `lesson_versions` (+ `lesson_blocks`, `exercises`, `exercise_options`) | **Immutable** | Snapshot yang dipakai learner; tidak pernah berubah |

Alur:

```mermaid
flowchart LR
    A["content_revisions<br/>status=draft"] -->|"ajukan"| B["content_revisions<br/>status=in_review"]
    B --> C{"content_reviews"}
    C -->|"changes_requested"| A
    C -->|"rejected"| D["content_revisions<br/>status=rejected"]
    C -->|"approved"| E["lesson_versions<br/>IMMUTABLE"]
    E --> F["lesson_blocks<br/>exercises<br/>exercise_options"]
    F --> G["lessons.current_version_id"]
    G --> H["lesson_attempts<br/>(merujuk version id)"]
```

### 7.3 Perubahan versi adalah penambahan, bukan penimpaan

```sql
CREATE TABLE lesson_versions (
    id                   uuid PRIMARY KEY,
    lesson_id            uuid NOT NULL,
    version_number       integer NOT NULL,
    content_revision_id  uuid,
    title                text NOT NULL,
    summary              text,
    objectives           jsonb NOT NULL DEFAULT '[]'::jsonb,
    objectives_schema_version smallint NOT NULL DEFAULT 1,
    content_checksum     bytea NOT NULL,
    estimated_minutes    smallint,
    created_by           uuid,
    created_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_versions__lesson_id
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_versions__content_revision_id
        FOREIGN KEY (content_revision_id) REFERENCES content_revisions (id)
        ON DELETE SET NULL,
    CONSTRAINT fk_lesson_versions__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_lesson_versions__lesson_number UNIQUE (lesson_id, version_number),
    -- Wajib ada agar lessons/lesson_attempts dapat memakai FK komposit.
    CONSTRAINT uq_lesson_versions__id_lesson UNIQUE (id, lesson_id),
    CONSTRAINT ck_lesson_versions__version_positive CHECK (version_number >= 1),
    CONSTRAINT ck_lesson_versions__objectives_array
        CHECK (jsonb_typeof(objectives) = 'array'),
    CONSTRAINT ck_lesson_versions__objectives_schema
        CHECK (objectives_schema_version >= 1),
    CONSTRAINT ck_lesson_versions__estimated_minutes
        CHECK (estimated_minutes IS NULL OR estimated_minutes BETWEEN 1 AND 240)
);
```

Tidak ada kolom `updated_at` dan tidak ada `UPDATE` yang diizinkan; trigger
`prevent_mutation()` menolak `UPDATE` dan `DELETE` (lihat §6.2).

`content_checksum` (SHA-256) adalah sidik jari versi: dipakai untuk mendeteksi bahwa
konten yang ditampilkan ke pengguna identik dengan yang tercatat saat lulus verifikasi.

### 7.4 Kemutlakan dijaga oleh `RESTRICT` berlapis

`lesson_attempts` merujuk `lesson_versions` dengan `ON DELETE RESTRICT`. Karena
`lesson_blocks`, `exercises`, dan `exercise_options` adalah anak dari versi itu, satu
attempt yang sudah tercatat akan mencegah penghapusan seluruh rantai versi tersebut.
Konten yang sudah dipakai harus di-*archive*, bukan dihapus.

### 7.5 Rollback versi

Tidak ada "delete version". Rollback = memindahkan `lessons.current_version_id` ke versi
yang lebih lama:

```sql
UPDATE lessons
   SET current_version_id = $1
 WHERE id = $2;
```

Riwayat tetap utuh karena `lesson_attempts` menyimpan `lesson_version_id` miliknya sendiri.

---

## 8. Ringkasan Domain dan Tabel

57 tabel aplikasi, dikelompokkan per domain. Diagram relasi ada di
[`entity-relationship.md`](./entity-relationship.md); strategi index ada di
[`database-indexing.md`](./database-indexing.md).

| # | Domain | Jumlah | Tabel |
| --- | --- | --- | --- |
| 0 | Infrastruktur | 1 | `schema_meta` |
| 1 | Identity & Auth | 12 | `users`, `user_profiles`, `user_preferences`, `sessions`, `refresh_tokens`, `email_verifications`, `password_reset_tokens`, `roles`, `permissions`, `role_permissions`, `user_roles`, `audit_logs` |
| 2 | Language | 5 | `languages`, `level_frameworks`, `language_levels`, `user_learning_languages`, `learning_goals` |
| 3 | Content | 14 | `media_assets`, `learning_paths`, `courses`, `course_levels`, `units`, `lessons`, `content_revisions`, `content_reviews`, `lesson_versions`, `lesson_blocks`, `exercises`, `exercise_options`, `vocabulary_entries`, `grammar_topics` |
| 4 | Progress | 6 | `course_enrollments`, `user_learning_progress`, `lesson_attempts`, `exercise_attempts`, `lesson_completions`, `user_activity_logs` |
| 5 | Vocabulary & Review | 4 | `user_vocabulary`, `review_cards`, `review_schedules`, `review_history` |
| 6 | Gamification | 6 | `xp_transactions`, `user_xp_totals`, `user_streaks`, `achievements`, `user_achievements`, `leaderboard_snapshots` |
| 7 | Notification | 4 | `notifications`, `notification_preferences`, `device_tokens`, `notification_jobs` |
| 8 | Monetization (opsional) | 4 | `subscription_plans`, `user_subscriptions`, `payment_transactions`, `entitlements` |
| 9 | Sync | 1 | `client_events` |

Domain 8 **opsional**: tabelnya dibuat tetapi hanya dipakai bila flag
`FEATURE_MONETIZATION=true`. Lihat `.env.example`.

---

## 9. Level Bahasa Tanpa Klaim Ekuivalensi

Tiga tabel menangani level:

```sql
CREATE TABLE level_frameworks (
    id            uuid PRIMARY KEY,
    code          text NOT NULL,
    name          text NOT NULL,
    issuing_body  text,
    scale_min     smallint NOT NULL,
    scale_max     smallint NOT NULL,
    description   text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_level_frameworks__code UNIQUE (code),
    CONSTRAINT ck_level_frameworks__code_format
        CHECK (code ~ '^[A-Z][A-Z0-9]{1,15}$'),
    CONSTRAINT ck_level_frameworks__scale CHECK (scale_min < scale_max)
);

CREATE TABLE language_levels (
    id           uuid PRIMARY KEY,
    framework_id uuid NOT NULL,
    language_id  uuid NOT NULL,
    code         text NOT NULL,
    label        text NOT NULL,
    sort_order   smallint NOT NULL,
    description  text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_language_levels__framework_id
        FOREIGN KEY (framework_id) REFERENCES level_frameworks (id) ON DELETE RESTRICT,
    CONSTRAINT fk_language_levels__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT uq_language_levels__framework_language_code
        UNIQUE (framework_id, language_id, code),
    CONSTRAINT uq_language_levels__framework_language_order
        UNIQUE (framework_id, language_id, sort_order),
    -- Dibutuhkan FK komposit pada courses/course_levels/lessons.
    CONSTRAINT uq_language_levels__id_language UNIQUE (id, language_id),
    CONSTRAINT ck_language_levels__sort_positive CHECK (sort_order >= 1)
);
```

**Keputusan tegas: tidak ada tabel `level_equivalences` dan tidak ada kolom pemetaan
CEFR↔JLPT↔TOPIK↔HSK di skema ini.**

Alasannya:

1. **CEFR** adalah kerangka *kompetensi fungsional* (A1–C2) yang deskriptornya bersifat
   lintas bahasa dan tidak dirancang untuk ujian tertentu.
2. **JLPT** (Japanese Language Proficiency Test, N5–N1) adalah ujian dengan spesifikasi
   kosakata/kanji dan skala skor sendiri.
3. **TOPIK** (Test of Proficiency in Korean, 1급–6급) memiliki dua tingkat ujian (I dan II)
   dengan sublevel internal.
4. **HSK** (Hanyu Shuiping Kaoshi, HSK 1–6 pada standar 2.0; standar 3.0 memakai
   HSK 3.0 1–9 beserta band) memiliki jumlah kata target per level.

Pemetaan "N3 ≈ B1" adalah penyederhanaan yang banyak beredar tetapi tidak bersumber dari
dokumen penetapan resmi yang dapat dipertanggungjawabkan, dan tidak stabil antar revisi
standar. Karena itu:

- `language_levels` menyimpan level **milik satu framework untuk satu bahasa**.
- Target level pengguna (`user_learning_languages.target_level_id`,
  `learning_goals.target_level_id`, `courses.level_id`) selalu menunjuk level dalam
  framework yang sama dengan bahasa yang dipelajari.
- Tidak ada query lintas framework yang menghasilkan "setara dengan".
- Bila kelak ada kebutuhan bisnis yang sah (mis. menampilkan estimasi untuk pengguna
  yang berpindah framework), pemetaannya **wajib**:
  1. dibuat sebagai tabel terpisah dengan kolom `source_citation` dan `reviewed_by`,
  2. ditinjau oleh penanggung jawab akademik,
  3. didokumentasikan di `docs/07-learning-engine/` beserta sitasi,
  4. ditambahkan lewat migration baru.
  Sampai itu terjadi, skema ini **menolak** menyatakannya.

**Konsekuensi produk:** seorang pengguna pemula Jepang melihat pilihan "JLPT N5–N1", bukan
"A1–C2". Ini disengaja dan lebih jujur daripada menampilkan ekuivalensi yang tidak
terverifikasi.

---

## 10. DDL Konseptual per Domain

> **Urutan eksekusi bersifat material.** Tabel yang menjadi target FK harus dibuat lebih
> dulu. Urutan di bawah ini adalah urutan yang dipakai migration
> (`database-migrations.md` §5). Karena `lessons` ↔ `lesson_versions` saling merujuk,
> FK siklus ditambahkan lewat `ALTER TABLE` setelah kedua tabel ada.

### 10.1 Infrastruktur

```sql
CREATE TABLE schema_meta (
    id                boolean PRIMARY KEY DEFAULT true,
    data_model_version smallint NOT NULL,
    environment       text NOT NULL,
    seed_dataset      text,
    seeded_at         timestamptz,
    updated_at        timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT ck_schema_meta__single_row CHECK (id),
    CONSTRAINT ck_schema_meta__environment CHECK (environment IN (
        'development', 'test', 'staging', 'production')),
    CONSTRAINT ck_schema_meta__seed_only_non_prod
        CHECK (environment IN ('development', 'test')
               OR (seed_dataset IS NULL AND seeded_at IS NULL))
);
```

`schema_meta` adalah penjaga terakhir pemisahan seed dan produksi (§12.3). Constraint
`ck_schema_meta__seed_only_non_prod` membuat database `staging`/`production` **menolak**
dicatat sebagai berisi dataset seed. Baris ini di-*upsert* oleh migrasi awal dan oleh
skrip seed.

### 10.2 Domain Identity & Auth

```sql
CREATE TABLE users (
    id                uuid PRIMARY KEY,
    email             text NOT NULL,
    email_normalized  text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
    password_hash     text,
    status            text NOT NULL DEFAULT 'pending_verification',
    email_verified_at timestamptz,
    last_login_at     timestamptz,
    failed_login_count smallint NOT NULL DEFAULT 0,
    locked_until      timestamptz,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT ck_users__email_format
        CHECK (position('@' IN email) > 1 AND length(email) <= 320),
    CONSTRAINT ck_users__status CHECK (status IN (
        'pending_verification', 'active', 'suspended', 'deleted')),
    CONSTRAINT ck_users__password_hash_length
        CHECK (password_hash IS NULL OR length(password_hash) >= 20),
    CONSTRAINT ck_users__verified_implies_timestamp
        CHECK (status <> 'active' OR email_verified_at IS NOT NULL),
    CONSTRAINT ck_users__failed_login_nonnegative CHECK (failed_login_count >= 0),
    -- Soft-deleted harus berstatus deleted, dan sebaliknya; mencegah dua sumber kebenaran.
    CONSTRAINT ck_users__deleted_at_consistency
        CHECK ((deleted_at IS NOT NULL) = (status = 'deleted'))
);
```

**Catatan `email_normalized`:** kolom *generated stored* menjamin normalisasi tidak dapat
dilewati oleh jalur tulis mana pun. Ia menjadi target index unik parsial, sehingga
pencarian email selalu memakai nilai yang sama tanpa `lower()` di setiap query.

**Catatan `password_hash` nullable:** disiapkan untuk autentikasi eksternal (OIDC) di masa
depan. Bila `NULL`, pengguna tidak dapat login dengan password. Panjang minimum 20
mencegah hash yang jelas-jelas bukan Argon2id (hash Argon2id ≈ 97 karakter) tersimpan
karena bug.

```sql
CREATE TABLE user_profiles (
    user_id         uuid PRIMARY KEY,
    display_name    text NOT NULL,
    avatar_media_id uuid,
    bio             text,
    country_code    char(2),
    birth_year      smallint,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_profiles__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_profiles__avatar_media_id
        FOREIGN KEY (avatar_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
    CONSTRAINT ck_user_profiles__display_name_length
        CHECK (length(btrim(display_name)) BETWEEN 1 AND 80),
    CONSTRAINT ck_user_profiles__bio_length
        CHECK (bio IS NULL OR length(bio) <= 1000),
    CONSTRAINT ck_user_profiles__country_code
        CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
    CONSTRAINT ck_user_profiles__birth_year
        CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100)
);

CREATE TABLE user_preferences (
    user_id                uuid PRIMARY KEY,
    daily_goal_minutes     smallint NOT NULL DEFAULT 15,
    new_cards_per_day      smallint NOT NULL DEFAULT 20,
    review_cards_per_day   smallint NOT NULL DEFAULT 100,
    ui_locale              text NOT NULL DEFAULT 'id',
    theme                  text NOT NULL DEFAULT 'system',
    reduced_motion         boolean NOT NULL DEFAULT false,
    audio_autoplay         boolean NOT NULL DEFAULT true,
    show_romanization      boolean NOT NULL DEFAULT true,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_preferences__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_preferences__daily_goal
        CHECK (daily_goal_minutes BETWEEN 5 AND 240),
    CONSTRAINT ck_user_preferences__new_cards
        CHECK (new_cards_per_day BETWEEN 0 AND 500),
    CONSTRAINT ck_user_preferences__review_cards
        CHECK (review_cards_per_day BETWEEN 0 AND 1000),
    CONSTRAINT ck_user_preferences__theme CHECK (theme IN ('system', 'light', 'dark')),
    CONSTRAINT ck_user_preferences__locale
        CHECK (ui_locale ~ '^[a-z]{2}(-[A-Z]{2})?$')
);
```

```sql
CREATE TABLE sessions (
    id               uuid PRIMARY KEY,
    user_id          uuid NOT NULL,
    token_hash       bytea NOT NULL,
    ip_address       inet,
    user_agent       text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    last_seen_at     timestamptz NOT NULL DEFAULT now(),
    expires_at       timestamptz NOT NULL,
    revoked_at       timestamptz,
    revoke_reason    text,

    CONSTRAINT fk_sessions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_sessions__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_sessions__expiry_after_creation CHECK (expires_at > created_at),
    CONSTRAINT ck_sessions__revoke_reason CHECK (revoke_reason IS NULL OR revoke_reason IN (
        'logout', 'password_change', 'admin_revoke', 'suspicious_activity', 'expired'))
);

CREATE TABLE refresh_tokens (
    id             uuid PRIMARY KEY,
    user_id        uuid NOT NULL,
    session_id     uuid,
    family_id      uuid NOT NULL,
    token_hash     bytea NOT NULL,
    issued_at      timestamptz NOT NULL DEFAULT now(),
    expires_at     timestamptz NOT NULL,
    used_at        timestamptz,
    revoked_at     timestamptz,
    replaced_by_id uuid,
    device_label   text,

    CONSTRAINT fk_refresh_tokens__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_refresh_tokens__session_id
        FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE SET NULL,
    CONSTRAINT fk_refresh_tokens__replaced_by_id
        FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL,
    CONSTRAINT uq_refresh_tokens__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_refresh_tokens__expiry_after_issue CHECK (expires_at > issued_at),
    CONSTRAINT ck_refresh_tokens__no_self_replacement
        CHECK (replaced_by_id IS NULL OR replaced_by_id <> id)
);
```

`family_id` mendukung deteksi *refresh token reuse*: seluruh token dalam satu rangkaian
rotasi memiliki `family_id` yang sama. Bila token yang sudah `used_at` dipakai lagi,
seluruh famili dicabut (`revoked_at diisi`) — mitigasi pencurian token.

```sql
CREATE TABLE email_verifications (
    id          uuid PRIMARY KEY,
    user_id     uuid NOT NULL,
    email       text NOT NULL,
    token_hash  bytea NOT NULL,
    issued_at   timestamptz NOT NULL DEFAULT now(),
    expires_at  timestamptz NOT NULL,
    consumed_at timestamptz,

    CONSTRAINT fk_email_verifications__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_email_verifications__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_email_verifications__expiry_after_issue CHECK (expires_at > issued_at)
);

CREATE TABLE password_reset_tokens (
    id           uuid PRIMARY KEY,
    user_id      uuid NOT NULL,
    token_hash   bytea NOT NULL,
    requested_ip inet,
    issued_at    timestamptz NOT NULL DEFAULT now(),
    expires_at   timestamptz NOT NULL,
    consumed_at  timestamptz,

    CONSTRAINT fk_password_reset_tokens__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_password_reset_tokens__token_hash UNIQUE (token_hash),
    CONSTRAINT ck_password_reset_tokens__expiry_after_issue
        CHECK (expires_at > issued_at)
);
```

```sql
CREATE TABLE roles (
    id          uuid PRIMARY KEY,
    code        text NOT NULL,
    name        text NOT NULL,
    description text,
    is_system   boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_roles__code UNIQUE (code),
    CONSTRAINT ck_roles__code_format CHECK (code ~ '^[a-z][a-z0-9_]{1,39}$')
);

CREATE TABLE permissions (
    id          uuid PRIMARY KEY,
    code        text NOT NULL,
    resource    text NOT NULL,
    action      text NOT NULL,
    description text,
    created_at  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_permissions__code UNIQUE (code),
    CONSTRAINT uq_permissions__resource_action UNIQUE (resource, action),
    CONSTRAINT ck_permissions__code_format
        CHECK (code ~ '^[a-z][a-z0-9_]*:[a-z][a-z0-9_]*$'),
    CONSTRAINT ck_permissions__code_matches_parts
        CHECK (code = resource || ':' || action)
);

CREATE TABLE role_permissions (
    role_id       uuid NOT NULL,
    permission_id uuid NOT NULL,
    granted_at    timestamptz NOT NULL DEFAULT now(),
    granted_by    uuid,

    CONSTRAINT pk_role_permissions PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_role_permissions__role_id
        FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions__permission_id
        FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions__granted_by
        FOREIGN KEY (granted_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE user_roles (
    user_id    uuid NOT NULL,
    role_id    uuid NOT NULL,
    granted_at timestamptz NOT NULL DEFAULT now(),
    granted_by uuid,
    expires_at timestamptz,

    CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles__role_id
        FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_roles__granted_by
        FOREIGN KEY (granted_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_user_roles__expires_after_grant
        CHECK (expires_at IS NULL OR expires_at > granted_at)
);
```

`ck_permissions__code_matches_parts` menjamin `code` selalu `resource:action`. Redundansi
ini disengaja: kode yang ditulis di kode Rust tidak dapat menyimpang dari pasangan
resource/action yang dipakai untuk audit dan UI admin.

```sql
CREATE TABLE audit_logs (
    id                  uuid PRIMARY KEY,
    actor_user_id       uuid,
    actor_role          text,
    action              text NOT NULL,
    resource_type       text NOT NULL,
    resource_id         uuid,
    outcome             text NOT NULL,
    ip_address          inet,
    user_agent          text,
    request_id          text,
    metadata            jsonb NOT NULL DEFAULT '{}'::jsonb,
    metadata_schema_version smallint NOT NULL DEFAULT 1,
    created_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_audit_logs__actor_user_id
        FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_audit_logs__outcome CHECK (outcome IN ('success', 'failure')),
    CONSTRAINT ck_audit_logs__action_format
        CHECK (action ~ '^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$'),
    CONSTRAINT ck_audit_logs__metadata_object
        CHECK (jsonb_typeof(metadata) = 'object'),
    CONSTRAINT ck_audit_logs__schema_version CHECK (metadata_schema_version >= 1)
);
```

`audit_logs` bersifat append-only (§6.2). `actor_user_id` memakai `SET NULL` agar catatan
tetap ada meski akun pelaku dihapus; `actor_role` disimpan sebagai teks agar peran saat
kejadian tidak berubah ketika role di-*rename*.

### 10.3 Domain Language

```sql
CREATE TABLE languages (
    id             uuid PRIMARY KEY,
    code           text NOT NULL,
    name_en        text NOT NULL,
    name_native    text NOT NULL,
    script         text,
    text_direction text NOT NULL DEFAULT 'ltr',
    is_active      boolean NOT NULL DEFAULT true,
    sort_order     smallint NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_languages__code UNIQUE (code),
    CONSTRAINT ck_languages__code_format
        CHECK (code ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
    CONSTRAINT ck_languages__text_direction
        CHECK (text_direction IN ('ltr', 'rtl')),
    CONSTRAINT ck_languages__sort_nonnegative CHECK (sort_order >= 0)
);

CREATE TABLE user_learning_languages (
    id              uuid PRIMARY KEY,
    user_id         uuid NOT NULL,
    language_id     uuid NOT NULL,
    target_level_id uuid,
    status          text NOT NULL DEFAULT 'active',
    started_at      timestamptz NOT NULL DEFAULT now(),
    ended_at        timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_learning_languages__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_learning_languages__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_learning_languages__target_level_id
        FOREIGN KEY (target_level_id) REFERENCES language_levels (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_user_learning_languages__status
        CHECK (status IN ('active', 'paused', 'completed', 'dropped')),
    CONSTRAINT ck_user_learning_languages__ended_at_consistency
        CHECK ((status IN ('completed', 'dropped')) = (ended_at IS NOT NULL)),
    CONSTRAINT ck_user_learning_languages__ended_after_started
        CHECK (ended_at IS NULL OR ended_at >= started_at)
);
```

**Constraint `ended_at_consistency`** mencegah dua sumber kebenaran: status "selesai"
tanpa tanggal, atau tanggal berhenti pada bahasa yang masih aktif. Keduanya adalah bug
data yang mahal dideteksi belakangan.

Level target harus satu bahasa dengan `language_id`; integritas ini ditegakkan aplikasi
dan (untuk `courses`) oleh FK komposit di §10.4.

```sql
CREATE TABLE learning_goals (
    id                         uuid PRIMARY KEY,
    user_id                    uuid NOT NULL,
    user_learning_language_id  uuid NOT NULL,
    daily_goal_minutes         smallint,
    weekly_lesson_target       smallint,
    target_level_id            uuid,
    target_date                date,
    achieved_at                timestamptz,
    created_at                 timestamptz NOT NULL DEFAULT now(),
    updated_at                 timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_learning_goals__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_learning_goals__user_learning_language_id
        FOREIGN KEY (user_learning_language_id)
        REFERENCES user_learning_languages (id) ON DELETE CASCADE,
    CONSTRAINT fk_learning_goals__target_level_id
        FOREIGN KEY (target_level_id) REFERENCES language_levels (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_learning_goals__at_least_one_dimension CHECK (
        daily_goal_minutes IS NOT NULL
        OR weekly_lesson_target IS NOT NULL
        OR target_level_id IS NOT NULL
        OR target_date IS NOT NULL),
    CONSTRAINT ck_learning_goals__daily_minutes
        CHECK (daily_goal_minutes IS NULL OR daily_goal_minutes BETWEEN 5 AND 480),
    CONSTRAINT ck_learning_goals__weekly_lessons
        CHECK (weekly_lesson_target IS NULL OR weekly_lesson_target BETWEEN 1 AND 100)
);
```

### 10.4 Domain Content

```sql
CREATE TABLE media_assets (
    id              uuid PRIMARY KEY,
    storage_key     text NOT NULL,
    media_type      text NOT NULL,
    mime_type       text NOT NULL,
    byte_size       bigint NOT NULL,
    checksum_sha256 bytea,
    duration_ms     integer,
    width           integer,
    height          integer,
    alt_text        text,
    language_id     uuid,
    uploaded_by     uuid,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    deleted_at      timestamptz,

    CONSTRAINT uq_media_assets__storage_key UNIQUE (storage_key),
    CONSTRAINT fk_media_assets__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE SET NULL,
    CONSTRAINT fk_media_assets__uploaded_by
        FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_media_assets__media_type
        CHECK (media_type IN ('audio', 'image', 'video', 'document')),
    CONSTRAINT ck_media_assets__byte_size
        CHECK (byte_size > 0 AND byte_size <= 26214400),   -- 25 MiB, = S3_MAX_UPLOAD_BYTES
    CONSTRAINT ck_media_assets__duration_positive
        CHECK (duration_ms IS NULL OR duration_ms > 0),
    CONSTRAINT ck_media_assets__audio_has_duration
        CHECK (media_type <> 'audio' OR duration_ms IS NOT NULL),
    CONSTRAINT ck_media_assets__dimensions
        CHECK ((width IS NULL AND height IS NULL)
               OR (width > 0 AND height > 0)),
    CONSTRAINT ck_media_assets__image_has_dimensions
        CHECK (media_type <> 'image' OR (width IS NOT NULL AND height IS NOT NULL))
);
```

`storage_key` adalah kunci objek S3 tanpa nama bucket. Batas 25 MiB diselaraskan dengan
`S3_MAX_UPLOAD_BYTES` di `.env.example`; bila batas itu diubah, migration baru harus
menyesuaikan `CHECK`.

```sql
CREATE TABLE learning_paths (
    id           uuid PRIMARY KEY,
    language_id  uuid NOT NULL,
    slug         text NOT NULL,
    title        text NOT NULL,
    description  text,
    status       text NOT NULL DEFAULT 'draft',
    published_at timestamptz,
    created_by   uuid,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    deleted_at   timestamptz,

    CONSTRAINT fk_learning_paths__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_learning_paths__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_learning_paths__slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_learning_paths__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_learning_paths__published_at_consistency
        CHECK ((status = 'published') = (published_at IS NOT NULL))
);

CREATE TABLE courses (
    id                   uuid PRIMARY KEY,
    learning_path_id     uuid,
    language_id          uuid NOT NULL,
    level_id             uuid,
    slug                 text NOT NULL,
    title                text NOT NULL,
    subtitle             text,
    description          text,
    cover_media_id       uuid,
    estimated_minutes    integer,
    status               text NOT NULL DEFAULT 'draft',
    published_at         timestamptz,
    created_by           uuid,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),
    deleted_at           timestamptz,

    CONSTRAINT fk_courses__learning_path_id
        FOREIGN KEY (learning_path_id) REFERENCES learning_paths (id)
        ON DELETE SET NULL,
    CONSTRAINT fk_courses__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_courses__cover_media_id
        FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
    CONSTRAINT fk_courses__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    -- FK komposit: level WAJIB milik bahasa kursus. MATCH SIMPLE berarti
    -- constraint dilewati bila level_id NULL (kursus tanpa level spesifik).
    CONSTRAINT fk_courses__level_language
        FOREIGN KEY (level_id, language_id)
        REFERENCES language_levels (id, language_id) ON DELETE RESTRICT,
    CONSTRAINT uq_courses__id_language UNIQUE (id, language_id),
    CONSTRAINT ck_courses__slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_courses__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_courses__published_at_consistency
        CHECK ((status = 'published') = (published_at IS NOT NULL)),
    CONSTRAINT ck_courses__estimated_minutes
        CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)
);
```

**Mengapa FK komposit?** Tanpa itu, `courses.language_id = 'en'` dapat dipasangkan dengan
`level_id` milik bahasa Jepang (JLPT N3) dan database akan menerimanya. FK komposit
menjadikan kombinasi salah tersebut mustahil disimpan, bukan sekadar dicegah di
aplikasi.

```sql
CREATE TABLE course_levels (
    course_id   uuid NOT NULL,
    level_id    uuid NOT NULL,
    language_id uuid NOT NULL,
    is_primary  boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_course_levels PRIMARY KEY (course_id, level_id),
    CONSTRAINT fk_course_levels__course_language
        FOREIGN KEY (course_id, language_id)
        REFERENCES courses (id, language_id) ON DELETE CASCADE,
    CONSTRAINT fk_course_levels__level_language
        FOREIGN KEY (level_id, language_id)
        REFERENCES language_levels (id, language_id) ON DELETE RESTRICT
);
```

`language_id` di sini adalah **denormalisasi terbatas** yang ada semata-mata untuk
mengaktifkan dua FK komposit di atas. Nilainya tidak berdiri sendiri: ia dipaksa sama
dengan `courses.language_id` dan `language_levels.language_id`.

```sql
CREATE TABLE units (
    id                uuid PRIMARY KEY,
    course_id         uuid NOT NULL,
    slug              text NOT NULL,
    title             text NOT NULL,
    description       text,
    sort_order        integer NOT NULL DEFAULT 0,
    estimated_minutes integer,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT fk_units__course_id
        FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
    CONSTRAINT uq_units__course_slug UNIQUE (course_id, slug),
    CONSTRAINT ck_units__slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_units__sort_nonnegative CHECK (sort_order >= 0)
);
```

**`sort_order` sengaja tidak unik.** Urutan unik akan memaksa penulisan ulang massal
setiap kali editor menyisipkan satu unit di tengah. Urutan tampilan selalu
`ORDER BY sort_order, id` sehingga seri tetap deterministik. Alasan yang sama berlaku
untuk `lessons.sort_order`.

```sql
CREATE TABLE lessons (
    id                  uuid PRIMARY KEY,
    unit_id             uuid NOT NULL,
    language_id         uuid NOT NULL,
    level_id            uuid,
    slug                text NOT NULL,
    title               text NOT NULL,
    lesson_type         text NOT NULL DEFAULT 'standard',
    sort_order          integer NOT NULL DEFAULT 0,
    status              text NOT NULL DEFAULT 'draft',
    current_version_id  uuid,
    estimated_minutes   smallint NOT NULL DEFAULT 10,
    created_by          uuid,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,

    CONSTRAINT fk_lessons__unit_id
        FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE,
    CONSTRAINT fk_lessons__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_lessons__level_language
        FOREIGN KEY (level_id, language_id)
        REFERENCES language_levels (id, language_id) ON DELETE RESTRICT,
    CONSTRAINT fk_lessons__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_lessons__unit_slug UNIQUE (unit_id, slug),
    CONSTRAINT ck_lessons__slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_lessons__lesson_type CHECK (lesson_type IN (
        'standard', 'review', 'quiz', 'placement', 'story')),
    CONSTRAINT ck_lessons__status
        CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
    CONSTRAINT ck_lessons__estimated_minutes
        CHECK (estimated_minutes BETWEEN 1 AND 240),
    CONSTRAINT ck_lessons__published_needs_version
        CHECK (status <> 'published' OR current_version_id IS NOT NULL)
);
```

FK untuk `current_version_id` ditambahkan setelah `lesson_versions` dibuat (§10.4 lanjutan),
karena kedua tabel saling merujuk:

```sql
ALTER TABLE lessons
    ADD CONSTRAINT fk_lessons__current_version
    FOREIGN KEY (current_version_id, id)
    REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT;
```

Constraint komposit `(current_version_id, id) → (id, lesson_id)` menjamin bahwa versi yang
ditunjuk **milik lesson itu sendiri**, bukan versi lesson lain. Dengan `MATCH SIMPLE`,
constraint otomatis dilewati ketika `current_version_id` NULL (lesson draf).

```sql
CREATE TABLE content_revisions (
    id                    uuid PRIMARY KEY,
    lesson_id             uuid NOT NULL,
    revision_number       integer NOT NULL,
    payload               jsonb NOT NULL,
    payload_schema_version smallint NOT NULL,
    status                text NOT NULL DEFAULT 'draft',
    notes                 text,
    created_by            uuid,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_content_revisions__lesson_id
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
    CONSTRAINT fk_content_revisions__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_content_revisions__lesson_number
        UNIQUE (lesson_id, revision_number),
    CONSTRAINT ck_content_revisions__revision_positive
        CHECK (revision_number >= 1),
    CONSTRAINT ck_content_revisions__status CHECK (status IN (
        'draft', 'in_review', 'approved', 'rejected', 'superseded')),
    CONSTRAINT ck_content_revisions__payload_object
        CHECK (jsonb_typeof(payload) = 'object'),
    CONSTRAINT ck_content_revisions__schema_version
        CHECK (payload_schema_version >= 1)
);

CREATE TABLE content_reviews (
    id                  uuid PRIMARY KEY,
    content_revision_id uuid NOT NULL,
    reviewer_id         uuid,
    decision            text NOT NULL,
    comment             text,
    decided_at          timestamptz NOT NULL DEFAULT now(),
    created_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_content_reviews__content_revision_id
        FOREIGN KEY (content_revision_id) REFERENCES content_revisions (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_content_reviews__reviewer_id
        FOREIGN KEY (reviewer_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_content_reviews__decision
        CHECK (decision IN ('approved', 'rejected', 'changes_requested')),
    CONSTRAINT ck_content_reviews__comment_length
        CHECK (comment IS NULL OR length(comment) <= 4000)
);
```

```sql
CREATE TABLE lesson_blocks (
    id                  uuid PRIMARY KEY,
    lesson_version_id   uuid NOT NULL,
    block_type          text NOT NULL,
    sort_order          integer NOT NULL,
    payload             jsonb NOT NULL DEFAULT '{}'::jsonb,
    payload_schema_version smallint NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_blocks__lesson_version_id
        FOREIGN KEY (lesson_version_id) REFERENCES lesson_versions (id)
        ON DELETE CASCADE,
    CONSTRAINT uq_lesson_blocks__version_order
        UNIQUE (lesson_version_id, sort_order),
    CONSTRAINT ck_lesson_blocks__block_type CHECK (block_type IN (
        'text', 'dialogue', 'grammar_note', 'vocabulary_list',
        'exercise_group', 'media', 'audio', 'pronunciation')),
    CONSTRAINT ck_lesson_blocks__sort_nonnegative CHECK (sort_order >= 0),
    CONSTRAINT ck_lesson_blocks__payload_object
        CHECK (jsonb_typeof(payload) = 'object'),
    CONSTRAINT ck_lesson_blocks__schema_version
        CHECK (payload_schema_version >= 1)
);

CREATE TABLE exercises (
    id                    uuid PRIMARY KEY,
    lesson_version_id     uuid NOT NULL,
    lesson_block_id       uuid,
    exercise_type         text NOT NULL,
    prompt                text NOT NULL,
    config                jsonb NOT NULL DEFAULT '{}'::jsonb,
    config_schema_version smallint NOT NULL,
    points                smallint NOT NULL DEFAULT 10,
    sort_order            integer NOT NULL DEFAULT 0,
    created_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_exercises__lesson_version_id
        FOREIGN KEY (lesson_version_id) REFERENCES lesson_versions (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_exercises__lesson_block_id
        FOREIGN KEY (lesson_block_id) REFERENCES lesson_blocks (id)
        ON DELETE CASCADE,
    CONSTRAINT ck_exercises__exercise_type CHECK (exercise_type IN (
        'multiple_choice', 'translate', 'fill_blank', 'listen_select',
        'speak_repeat', 'match_pairs', 'order_tokens', 'type_answer')),
    CONSTRAINT ck_exercises__points CHECK (points BETWEEN 1 AND 100),
    CONSTRAINT ck_exercises__sort_nonnegative CHECK (sort_order >= 0),
    CONSTRAINT ck_exercises__config_object CHECK (jsonb_typeof(config) = 'object'),
    CONSTRAINT ck_exercises__config_schema CHECK (config_schema_version >= 1),
    CONSTRAINT ck_exercises__prompt_length
        CHECK (length(btrim(prompt)) BETWEEN 1 AND 2000)
);

CREATE TABLE exercise_options (
    id           uuid PRIMARY KEY,
    exercise_id  uuid NOT NULL,
    label        text NOT NULL,
    option_value text NOT NULL,
    is_correct   boolean NOT NULL DEFAULT false,
    sort_order   integer NOT NULL DEFAULT 0,
    created_at   timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_exercise_options__exercise_id
        FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE,
    CONSTRAINT uq_exercise_options__exercise_order
        UNIQUE (exercise_id, sort_order),
    CONSTRAINT ck_exercise_options__label_length
        CHECK (length(btrim(label)) BETWEEN 1 AND 500),
    CONSTRAINT ck_exercise_options__sort_nonnegative CHECK (sort_order >= 0)
);
```

**`points` bukan XP.** `exercises.points` adalah bobot internal butir soal (1–100) yang
dipakai untuk menghitung skor attempt. XP tidak pernah dihitung dari kolom ini oleh
client; service gamification memetakan skor ke XP melalui aturan server.

**`is_correct` adalah kunci jawaban.** Kolom ini tidak boleh pernah dikirim ke client.
Larangan ditegakkan di layer repository dengan memilih kolom eksplisit (bukan `SELECT *`),
dan diuji oleh integration test yang memeriksa bentuk respons endpoint exercise.

```sql
CREATE TABLE vocabulary_entries (
    id                uuid PRIMARY KEY,
    language_id       uuid NOT NULL,
    level_id          uuid,
    term              text NOT NULL,
    reading           text,
    romanization      text,
    part_of_speech    text,
    definition        text NOT NULL,
    definition_locale text NOT NULL DEFAULT 'id',
    example_sentence  text,
    example_translation text,
    audio_media_id    uuid,
    created_by        uuid,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    deleted_at        timestamptz,

    CONSTRAINT fk_vocabulary_entries__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_vocabulary_entries__level_language
        FOREIGN KEY (level_id, language_id)
        REFERENCES language_levels (id, language_id) ON DELETE RESTRICT,
    CONSTRAINT fk_vocabulary_entries__audio_media_id
        FOREIGN KEY (audio_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
    CONSTRAINT fk_vocabulary_entries__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_vocabulary_entries__term_length
        CHECK (length(btrim(term)) BETWEEN 1 AND 200),
    CONSTRAINT ck_vocabulary_entries__definition_length
        CHECK (length(btrim(definition)) BETWEEN 1 AND 2000),
    CONSTRAINT ck_vocabulary_entries__definition_locale
        CHECK (definition_locale ~ '^[a-z]{2}(-[A-Z]{2})?$')
);

CREATE TABLE grammar_topics (
    id                     uuid PRIMARY KEY,
    language_id            uuid NOT NULL,
    level_id               uuid,
    slug                   text NOT NULL,
    title                  text NOT NULL,
    explanation            text NOT NULL,
    examples               jsonb NOT NULL DEFAULT '[]'::jsonb,
    examples_schema_version smallint NOT NULL DEFAULT 1,
    created_by             uuid,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now(),
    deleted_at             timestamptz,

    CONSTRAINT fk_grammar_topics__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_grammar_topics__level_language
        FOREIGN KEY (level_id, language_id)
        REFERENCES language_levels (id, language_id) ON DELETE RESTRICT,
    CONSTRAINT fk_grammar_topics__created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_grammar_topics__language_slug UNIQUE (language_id, slug),
    CONSTRAINT ck_grammar_topics__slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_grammar_topics__examples_array
        CHECK (jsonb_typeof(examples) = 'array'),
    CONSTRAINT ck_grammar_topics__examples_schema
        CHECK (examples_schema_version >= 1)
);
```

Unik untuk `vocabulary_entries` memakai index ekspresi karena `reading` boleh `NULL`
(aksara Latin tidak punya pembacaan terpisah). Dijelaskan di
[`database-indexing.md`](./database-indexing.md) §5.3, bukan sebagai constraint tabel,
agar predikat `WHERE deleted_at IS NULL` ikut berlaku:

```sql
CREATE UNIQUE INDEX uq_vocabulary_entries__language_term
    ON vocabulary_entries (language_id, lower(term), coalesce(lower(reading), ''))
    WHERE deleted_at IS NULL;
```

### 10.5 Domain Progress

```sql
CREATE TABLE course_enrollments (
    id                        uuid PRIMARY KEY,
    user_id                   uuid NOT NULL,
    course_id                 uuid NOT NULL,
    user_learning_language_id uuid NOT NULL,
    status                    text NOT NULL DEFAULT 'active',
    enrolled_at               timestamptz NOT NULL DEFAULT now(),
    last_activity_at          timestamptz,
    completed_at              timestamptz,
    completed_lessons         integer NOT NULL DEFAULT 0,
    total_lessons             integer NOT NULL DEFAULT 0,
    progress_basis_points     integer NOT NULL DEFAULT 0,
    created_at                timestamptz NOT NULL DEFAULT now(),
    updated_at                timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_course_enrollments__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_course_enrollments__course_id
        FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_course_enrollments__user_learning_language_id
        FOREIGN KEY (user_learning_language_id)
        REFERENCES user_learning_languages (id) ON DELETE CASCADE,
    CONSTRAINT ck_course_enrollments__status
        CHECK (status IN ('active', 'completed', 'dropped')),
    CONSTRAINT ck_course_enrollments__counts CHECK (
        completed_lessons >= 0 AND total_lessons >= 0
        AND completed_lessons <= total_lessons),
    CONSTRAINT ck_course_enrollments__progress_range
        CHECK (progress_basis_points BETWEEN 0 AND 10000),
    CONSTRAINT ck_course_enrollments__completed_at_consistency
        CHECK ((status = 'completed') = (completed_at IS NOT NULL))
);
```

`progress_basis_points` adalah persentase dalam basis poin (0–10000 = 0,00%–100,00%).
Bilangan bulat dipilih agar penjumlahan dan perbandingan deterministik serta bebas dari
galat pembulatan floating point.

```sql
CREATE TABLE user_learning_progress (
    id                    uuid PRIMARY KEY,
    enrollment_id         uuid NOT NULL,
    unit_id               uuid NOT NULL,
    lessons_completed     integer NOT NULL DEFAULT 0,
    total_lessons         integer NOT NULL DEFAULT 0,
    progress_basis_points integer NOT NULL DEFAULT 0,
    last_lesson_id        uuid,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_learning_progress__enrollment_id
        FOREIGN KEY (enrollment_id) REFERENCES course_enrollments (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_user_learning_progress__unit_id
        FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_learning_progress__last_lesson_id
        FOREIGN KEY (last_lesson_id) REFERENCES lessons (id) ON DELETE SET NULL,
    CONSTRAINT uq_user_learning_progress__enrollment_unit
        UNIQUE (enrollment_id, unit_id),
    CONSTRAINT ck_user_learning_progress__counts CHECK (
        lessons_completed >= 0 AND total_lessons >= 0
        AND lessons_completed <= total_lessons),
    CONSTRAINT ck_user_learning_progress__progress_range
        CHECK (progress_basis_points BETWEEN 0 AND 10000)
);
```

Pembagian tanggung jawab agregat: `course_enrollments` menyimpan agregat tingkat kursus,
`user_learning_progress` menyimpan agregat tingkat unit. Keduanya turunan dari
`lesson_completions` dan diperbarui dalam transaksi yang sama.

```sql
CREATE TABLE lesson_attempts (
    id                 uuid PRIMARY KEY,
    user_id            uuid NOT NULL,
    lesson_id          uuid NOT NULL,
    lesson_version_id  uuid NOT NULL,
    enrollment_id      uuid,
    status             text NOT NULL DEFAULT 'in_progress',
    started_at         timestamptz NOT NULL DEFAULT now(),
    submitted_at       timestamptz,
    score_points       integer,
    max_points         integer NOT NULL DEFAULT 0,
    score_basis_points integer,
    duration_ms        integer,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_attempts__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_attempts__enrollment_id
        FOREIGN KEY (enrollment_id) REFERENCES course_enrollments (id)
        ON DELETE SET NULL,
    -- FK komposit: versi HARUS milik lesson ini. Inilah yang membuat riwayat
    -- tidak dapat dirusak oleh perubahan konten (lihat §7).
    CONSTRAINT fk_lesson_attempts__version_lesson
        FOREIGN KEY (lesson_version_id, lesson_id)
        REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT,
    CONSTRAINT uq_lesson_attempts__id_user UNIQUE (id, user_id),
    CONSTRAINT ck_lesson_attempts__status
        CHECK (status IN ('in_progress', 'submitted', 'abandoned', 'expired')),
    CONSTRAINT ck_lesson_attempts__submitted_at_consistency
        CHECK ((status = 'submitted') = (submitted_at IS NOT NULL)),
    CONSTRAINT ck_lesson_attempts__score_nonnegative
        CHECK (score_points IS NULL OR score_points >= 0),
    CONSTRAINT ck_lesson_attempts__max_points_nonnegative CHECK (max_points >= 0),
    CONSTRAINT ck_lesson_attempts__score_within_max
        CHECK (score_points IS NULL OR score_points <= max_points),
    CONSTRAINT ck_lesson_attempts__score_basis_range
        CHECK (score_basis_points IS NULL OR score_basis_points BETWEEN 0 AND 10000),
    CONSTRAINT ck_lesson_attempts__duration_nonnegative
        CHECK (duration_ms IS NULL OR duration_ms >= 0),
    CONSTRAINT ck_lesson_attempts__submitted_has_score
        CHECK (status <> 'submitted' OR (score_points IS NOT NULL
                                         AND score_basis_points IS NOT NULL))
);
```

```sql
CREATE TABLE exercise_attempts (
    id                  uuid PRIMARY KEY,
    lesson_attempt_id   uuid NOT NULL,
    user_id             uuid NOT NULL,
    exercise_id         uuid NOT NULL,
    attempt_number      smallint NOT NULL DEFAULT 1,
    answer              jsonb NOT NULL DEFAULT '{}'::jsonb,
    answer_schema_version smallint NOT NULL DEFAULT 1,
    is_correct          boolean,
    awarded_points      integer NOT NULL DEFAULT 0,
    response_ms         integer,
    answered_at         timestamptz NOT NULL DEFAULT now(),
    created_at          timestamptz NOT NULL DEFAULT now(),

    -- FK komposit: user_id WAJIB sama dengan pemilik lesson_attempt.
    CONSTRAINT fk_exercise_attempts__attempt_user
        FOREIGN KEY (lesson_attempt_id, user_id)
        REFERENCES lesson_attempts (id, user_id) ON DELETE CASCADE,
    CONSTRAINT fk_exercise_attempts__exercise_id
        FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE RESTRICT,
    CONSTRAINT uq_exercise_attempts__attempt_exercise_number
        UNIQUE (lesson_attempt_id, exercise_id, attempt_number),
    CONSTRAINT ck_exercise_attempts__attempt_number
        CHECK (attempt_number BETWEEN 1 AND 50),
    CONSTRAINT ck_exercise_attempts__answer_object
        CHECK (jsonb_typeof(answer) = 'object'),
    CONSTRAINT ck_exercise_attempts__answer_schema
        CHECK (answer_schema_version >= 1),
    CONSTRAINT ck_exercise_attempts__awarded_nonnegative
        CHECK (awarded_points >= 0),
    CONSTRAINT ck_exercise_attempts__response_nonnegative
        CHECK (response_ms IS NULL OR response_ms >= 0)
);
```

`user_id` di `exercise_attempts` adalah denormalisasi untuk query analitik per pengguna
tanpa join. Ia tidak dapat menyimpang karena FK komposit di atas.

```sql
CREATE TABLE lesson_completions (
    id                 uuid PRIMARY KEY,
    user_id            uuid NOT NULL,
    lesson_attempt_id  uuid NOT NULL,
    lesson_id          uuid NOT NULL,
    lesson_version_id  uuid NOT NULL,
    enrollment_id      uuid,
    is_first_completion boolean NOT NULL,
    completed_at       timestamptz NOT NULL DEFAULT now(),
    created_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_lesson_completions__attempt_user
        FOREIGN KEY (lesson_attempt_id, user_id)
        REFERENCES lesson_attempts (id, user_id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_completions__version_lesson
        FOREIGN KEY (lesson_version_id, lesson_id)
        REFERENCES lesson_versions (id, lesson_id) ON DELETE RESTRICT,
    CONSTRAINT fk_lesson_completions__enrollment_id
        FOREIGN KEY (enrollment_id) REFERENCES course_enrollments (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_lesson_completions__attempt UNIQUE (lesson_attempt_id)
);

-- Paling banyak satu "penyelesaian pertama" per pengguna per lesson.
CREATE UNIQUE INDEX uq_lesson_completions__first
    ON lesson_completions (user_id, lesson_id)
    WHERE is_first_completion;
```

```sql
CREATE TABLE user_activity_logs (
    id                 uuid PRIMARY KEY,
    user_id            uuid NOT NULL,
    activity_date      date NOT NULL,
    lessons_completed  integer NOT NULL DEFAULT 0,
    exercises_answered integer NOT NULL DEFAULT 0,
    reviews_completed  integer NOT NULL DEFAULT 0,
    study_minutes      integer NOT NULL DEFAULT 0,
    xp_earned          integer NOT NULL DEFAULT 0,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_activity_logs__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_user_activity_logs__user_date UNIQUE (user_id, activity_date),
    CONSTRAINT ck_user_activity_logs__counts CHECK (
        lessons_completed >= 0 AND exercises_answered >= 0
        AND reviews_completed >= 0 AND study_minutes >= 0)
);
```

**Aturan zona waktu untuk `activity_date`.** Nilai ini adalah tanggal kalender pada zona
IANA pengguna **saat aktivitas terjadi**, diselesaikan server memakai
`APP_DEFAULT_TIMEZONE` bila profil pengguna tidak tersedia. Konsekuensi yang disadari:
pengguna yang berpindah zona dapat memiliki dua baris untuk "hari" yang sama secara lokal.
Ini diterima karena streak adalah konsep kalender, dan konsistensi retroaktif tidak
mungkin dijamin. Baris ini adalah sumber perhitungan streak, bukan turunan dari
`lesson_completions`, agar pembacaan heatmap/streak tidak memindai tabel besar.

### 10.6 Domain Vocabulary & Review

```sql
CREATE TABLE user_vocabulary (
    id                  uuid PRIMARY KEY,
    user_id             uuid NOT NULL,
    vocabulary_entry_id uuid NOT NULL,
    language_id         uuid NOT NULL,
    source              text NOT NULL DEFAULT 'lesson',
    first_seen_at       timestamptz NOT NULL DEFAULT now(),
    last_seen_at        timestamptz,
    mastery_level       smallint NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,

    CONSTRAINT fk_user_vocabulary__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_vocabulary__vocabulary_entry_id
        FOREIGN KEY (vocabulary_entry_id) REFERENCES vocabulary_entries (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_vocabulary__language_id
        FOREIGN KEY (language_id) REFERENCES languages (id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_vocabulary__source
        CHECK (source IN ('lesson', 'manual', 'import')),
    CONSTRAINT ck_user_vocabulary__mastery
        CHECK (mastery_level BETWEEN 0 AND 5),
    CONSTRAINT ck_user_vocabulary__last_seen_after_first
        CHECK (last_seen_at IS NULL OR last_seen_at >= first_seen_at)
);

CREATE TABLE review_cards (
    id                 uuid PRIMARY KEY,
    user_vocabulary_id uuid NOT NULL,
    user_id            uuid NOT NULL,
    algorithm          text NOT NULL DEFAULT 'sm2',
    ease_factor        numeric(4,2) NOT NULL DEFAULT 2.50,
    interval_days      integer NOT NULL DEFAULT 0,
    repetitions        integer NOT NULL DEFAULT 0,
    lapses             integer NOT NULL DEFAULT 0,
    due_at             timestamptz NOT NULL DEFAULT now(),
    last_reviewed_at   timestamptz,
    suspended_at       timestamptz,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_cards__user_vocabulary_id
        FOREIGN KEY (user_vocabulary_id) REFERENCES user_vocabulary (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_review_cards__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_review_cards__user_vocabulary UNIQUE (user_vocabulary_id),
    CONSTRAINT ck_review_cards__algorithm CHECK (algorithm IN ('sm2')),
    CONSTRAINT ck_review_cards__ease_range
        CHECK (ease_factor BETWEEN 1.30 AND 3.00),
    CONSTRAINT ck_review_cards__interval_range
        CHECK (interval_days BETWEEN 0 AND 3650),
    CONSTRAINT ck_review_cards__repetitions
        CHECK (repetitions BETWEEN 0 AND 10000),
    CONSTRAINT ck_review_cards__lapses_nonnegative CHECK (lapses >= 0),
    -- Kartu yang sudah pernah diulang wajib punya jejak waktu ulasan terakhir.
    CONSTRAINT ck_review_cards__reviewed_consistency
        CHECK (repetitions = 0 OR last_reviewed_at IS NOT NULL)
);
```

`algorithm` dibatasi `CHECK (algorithm IN ('sm2'))` **secara sengaja**. Baseline SRS
adalah SM-2 (ADR-0008 di Phase 7). Menambahkan `'fsrs'` tanpa implementasi tervalidasi
akan melanggar aturan "dilarang mengklaim algo yang belum dipakai". Nilai baru hanya
masuk lewat migration yang menyertai implementasinya.

```sql
CREATE TABLE review_schedules (
    id             uuid PRIMARY KEY,
    review_card_id uuid NOT NULL,
    user_id        uuid NOT NULL,
    due_date       date NOT NULL,
    due_at         timestamptz NOT NULL,
    priority       smallint NOT NULL DEFAULT 100,
    status         text NOT NULL DEFAULT 'pending',
    served_at      timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_schedules__review_card_id
        FOREIGN KEY (review_card_id) REFERENCES review_cards (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_review_schedules__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_review_schedules__card_date
        UNIQUE (review_card_id, due_date),
    CONSTRAINT ck_review_schedules__priority
        CHECK (priority BETWEEN 0 AND 1000),
    CONSTRAINT ck_review_schedules__status CHECK (status IN (
        'pending', 'served', 'completed', 'skipped', 'expired')),
    CONSTRAINT ck_review_schedules__date_matches_due_at
        CHECK (due_date = (due_at AT TIME ZONE 'UTC')::date)
);
```

**Mengapa `review_schedules` ada padahal `review_cards.due_at` sudah menyimpan jatuh
tempo?** Keduanya menjawab pertanyaan berbeda:

- `review_cards.due_at` = state SM-2 (kapan kartu *seharusnya* muncul berikutnya).
- `review_schedules` = **materialisasi jendela antrean** per hari, yang dipakai klien
  mobile untuk mengambil antrean `hari ini + besok` secara offline dan untuk menyebar
  beban (kolom `priority`).

Konsekuensinya, isi `review_schedules` bersifat **turunan dan boleh dibuang** — dapat
dibangun ulang dari `review_cards` tanpa kehilangan kebenaran. Ini membuat proses
reschedule massal (mis. saat pengguna kembali setelah lama tidak aktif) dapat menghapus
dan membangun ulang jendela tanpa menyentuh state SM-2.

```sql
CREATE TABLE review_history (
    id                   uuid PRIMARY KEY,
    review_card_id       uuid NOT NULL,
    user_id              uuid NOT NULL,
    review_schedule_id   uuid,
    grade                smallint NOT NULL,
    reviewed_at          timestamptz NOT NULL DEFAULT now(),
    response_ms          integer,
    interval_before_days integer NOT NULL,
    interval_after_days  integer NOT NULL,
    ease_before          numeric(4,2) NOT NULL,
    ease_after           numeric(4,2) NOT NULL,
    created_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_review_history__review_card_id
        FOREIGN KEY (review_card_id) REFERENCES review_cards (id) ON DELETE CASCADE,
    CONSTRAINT fk_review_history__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_review_history__review_schedule_id
        FOREIGN KEY (review_schedule_id) REFERENCES review_schedules (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_review_history__grade CHECK (grade BETWEEN 0 AND 5),
    CONSTRAINT ck_review_history__intervals CHECK (
        interval_before_days >= 0 AND interval_after_days >= 0),
    CONSTRAINT ck_review_history__ease_range CHECK (
        ease_before BETWEEN 1.30 AND 3.00 AND ease_after BETWEEN 1.30 AND 3.00),
    CONSTRAINT ck_review_history__response_nonnegative
        CHECK (response_ms IS NULL OR response_ms >= 0)
);
```

`review_history` adalah **sumber kebenaran SM-2**: setiap jawaban menyimpan interval dan
ease sebelum/sesudah, sehingga keputusan algoritma dapat direproduksi dan diaudit meski
implementasinya berubah. Tabel ini append-only (§6.2).

### 10.7 Domain Gamification

```sql
CREATE TABLE user_streaks (
    user_id             uuid PRIMARY KEY,
    current_streak_days integer NOT NULL DEFAULT 0,
    longest_streak_days integer NOT NULL DEFAULT 0,
    last_activity_date  date,
    streak_started_on   date,
    grace_days_used     smallint NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_streaks__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_streaks__current_nonnegative CHECK (current_streak_days >= 0),
    CONSTRAINT ck_user_streaks__longest_nonnegative CHECK (longest_streak_days >= 0),
    CONSTRAINT ck_user_streaks__current_not_above_longest
        CHECK (current_streak_days <= longest_streak_days),
    CONSTRAINT ck_user_streaks__grace_days
        CHECK (grace_days_used BETWEEN 0 AND 31),
    CONSTRAINT ck_user_streaks__started_consistency
        CHECK ((current_streak_days = 0) OR (streak_started_on IS NOT NULL))
);

CREATE TABLE achievements (
    id                      uuid PRIMARY KEY,
    code                    text NOT NULL,
    name                    text NOT NULL,
    description             text,
    category                text NOT NULL,
    criteria                jsonb NOT NULL DEFAULT '{}'::jsonb,
    criteria_schema_version smallint NOT NULL DEFAULT 1,
    xp_reward               integer NOT NULL DEFAULT 0,
    is_active               boolean NOT NULL DEFAULT true,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_achievements__code UNIQUE (code),
    CONSTRAINT ck_achievements__code_format
        CHECK (code ~ '^[a-z][a-z0-9_]{2,63}$'),
    CONSTRAINT ck_achievements__category CHECK (category IN (
        'progress', 'streak', 'vocabulary', 'accuracy', 'social', 'milestone')),
    CONSTRAINT ck_achievements__criteria_object
        CHECK (jsonb_typeof(criteria) = 'object'),
    CONSTRAINT ck_achievements__criteria_schema
        CHECK (criteria_schema_version >= 1),
    CONSTRAINT ck_achievements__xp_reward
        CHECK (xp_reward BETWEEN 0 AND 10000)
);

CREATE TABLE user_achievements (
    id                        uuid PRIMARY KEY,
    user_id                   uuid NOT NULL,
    achievement_id            uuid NOT NULL,
    unlocked_at               timestamptz NOT NULL DEFAULT now(),
    progress_snapshot         jsonb NOT NULL DEFAULT '{}'::jsonb,
    progress_snapshot_schema_version smallint NOT NULL DEFAULT 1,
    xp_transaction_id         uuid,
    created_at                timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_achievements__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_achievements__achievement_id
        FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_achievements__xp_transaction_id
        FOREIGN KEY (xp_transaction_id) REFERENCES xp_transactions (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_user_achievements__user_achievement
        UNIQUE (user_id, achievement_id),
    CONSTRAINT ck_user_achievements__snapshot_object
        CHECK (jsonb_typeof(progress_snapshot) = 'object'),
    CONSTRAINT ck_user_achievements__snapshot_schema
        CHECK (progress_snapshot_schema_version >= 1)
);

CREATE TABLE leaderboard_snapshots (
    id                  uuid PRIMARY KEY,
    scope               text NOT NULL,
    scope_id            uuid,
    period              text NOT NULL,
    period_start        date NOT NULL,
    period_end          date NOT NULL,
    generated_at        timestamptz NOT NULL DEFAULT now(),
    rows                jsonb NOT NULL,
    rows_schema_version smallint NOT NULL DEFAULT 1,
    created_at          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT ck_leaderboard_snapshots__scope
        CHECK (scope IN ('global', 'language', 'course')),
    CONSTRAINT ck_leaderboard_snapshots__period
        CHECK (period IN ('daily', 'weekly', 'monthly', 'all_time')),
    CONSTRAINT ck_leaderboard_snapshots__period_range
        CHECK (period_end >= period_start),
    CONSTRAINT ck_leaderboard_snapshots__scope_id_consistency
        CHECK ((scope = 'global') = (scope_id IS NULL)),
    CONSTRAINT ck_leaderboard_snapshots__rows_array
        CHECK (jsonb_typeof(rows) = 'array'),
    CONSTRAINT ck_leaderboard_snapshots__rows_schema
        CHECK (rows_schema_version >= 1),
    -- NULLS NOT DISTINCT (PostgreSQL 15+): papan peringkat global pun tidak boleh
    -- punya dua snapshot untuk periode yang sama.
    CONSTRAINT uq_leaderboard_snapshots__identity
        UNIQUE NULLS NOT DISTINCT (scope, scope_id, period, period_start)
);
```

`rows` adalah satu-satunya JSONB di domain ini yang **sengaja** berupa read model
terdenormalisasi: papan peringkat dibaca jauh lebih sering daripada ditulis, dan
bentuknya berubah bila kebijakan peringkat berubah. Menyimpannya sebagai snapshot
membuat peringkat historis tidak berubah ketika XP pengguna bertambah kemudian.

### 10.8 Domain Notification

```sql
CREATE TABLE notifications (
    id                    uuid PRIMARY KEY,
    user_id               uuid NOT NULL,
    kind                  text NOT NULL,
    title                 text NOT NULL,
    body                  text NOT NULL,
    payload               jsonb NOT NULL DEFAULT '{}'::jsonb,
    payload_schema_version smallint NOT NULL DEFAULT 1,
    channels              text[] NOT NULL DEFAULT ARRAY['in_app']::text[],
    read_at               timestamptz,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_notifications__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_notifications__kind CHECK (kind IN (
        'streak_reminder', 'achievement_unlocked', 'review_due',
        'course_update', 'system', 'security_alert')),
    CONSTRAINT ck_notifications__payload_object
        CHECK (jsonb_typeof(payload) = 'object'),
    CONSTRAINT ck_notifications__payload_schema
        CHECK (payload_schema_version >= 1),
    CONSTRAINT ck_notifications__channels_allowed
        CHECK (channels <@ ARRAY['in_app', 'email', 'push']::text[]),
    CONSTRAINT ck_notifications__channels_not_empty
        CHECK (coalesce(array_length(channels, 1), 0) >= 1)
);

CREATE TABLE notification_preferences (
    id                uuid PRIMARY KEY,
    user_id           uuid NOT NULL,
    channel           text NOT NULL,
    kind              text NOT NULL,
    enabled           boolean NOT NULL DEFAULT true,
    quiet_hours_start time,
    quiet_hours_end   time,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_notification_preferences__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_notification_preferences__user_channel_kind
        UNIQUE (user_id, channel, kind),
    CONSTRAINT ck_notification_preferences__channel
        CHECK (channel IN ('in_app', 'email', 'push')),
    CONSTRAINT ck_notification_preferences__kind CHECK (kind IN (
        'streak_reminder', 'achievement_unlocked', 'review_due',
        'course_update', 'system', 'security_alert', 'all')),
    CONSTRAINT ck_notification_preferences__quiet_hours_pair
        CHECK ((quiet_hours_start IS NULL) = (quiet_hours_end IS NULL))
);

CREATE TABLE device_tokens (
    id           uuid PRIMARY KEY,
    user_id      uuid NOT NULL,
    platform     text NOT NULL,
    token        text NOT NULL,
    device_label text,
    app_version  text,
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    revoked_at   timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_device_tokens__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_device_tokens__platform_token UNIQUE (platform, token),
    CONSTRAINT ck_device_tokens__platform
        CHECK (platform IN ('android', 'ios', 'web')),
    CONSTRAINT ck_device_tokens__token_length
        CHECK (length(token) BETWEEN 16 AND 512)
);

CREATE TABLE notification_jobs (
    id              uuid PRIMARY KEY,
    notification_id uuid,
    user_id         uuid NOT NULL,
    channel         text NOT NULL,
    status          text NOT NULL DEFAULT 'pending',
    scheduled_for   timestamptz NOT NULL DEFAULT now(),
    attempt_count   smallint NOT NULL DEFAULT 0,
    max_attempts    smallint NOT NULL DEFAULT 5,
    last_error      text,
    locked_by       text,
    locked_until    timestamptz,
    sent_at         timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_notification_jobs__notification_id
        FOREIGN KEY (notification_id) REFERENCES notifications (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_notification_jobs__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_notification_jobs__channel CHECK (channel IN (
        'email', 'push', 'in_app')),
    CONSTRAINT ck_notification_jobs__status CHECK (status IN (
        'pending', 'processing', 'sent', 'failed', 'cancelled', 'dead_letter')),
    CONSTRAINT ck_notification_jobs__attempts CHECK (
        attempt_count >= 0 AND max_attempts BETWEEN 1 AND 10
        AND attempt_count <= max_attempts),
    CONSTRAINT ck_notification_jobs__sent_has_timestamp
        CHECK (status <> 'sent' OR sent_at IS NOT NULL),
    CONSTRAINT ck_notification_jobs__lock_pair
        CHECK ((locked_by IS NULL) = (locked_until IS NULL))
);
```

`notification_jobs` adalah antrean berbasis database (bukan Redis) karena pengiriman
notifikasi butuh jejak yang tahan restart dan dapat diaudit. Redis/Valkey tetap dipakai
untuk cache dan antrean yang boleh hilang. Kolom `locked_by`/`locked_until` memungkinkan
worker mengambil pekerjaan dengan pola `FOR UPDATE SKIP LOCKED`
(lihat `database-indexing.md` §7.4).

### 10.9 Domain Monetization (opsional, feature-flagged)

```sql
CREATE TABLE subscription_plans (
    id                      uuid PRIMARY KEY,
    code                    text NOT NULL,
    name                    text NOT NULL,
    price_cents             integer NOT NULL,
    currency                char(3) NOT NULL,
    billing_period          text NOT NULL,
    trial_days              smallint NOT NULL DEFAULT 0,
    features                jsonb NOT NULL DEFAULT '{}'::jsonb,
    features_schema_version smallint NOT NULL DEFAULT 1,
    is_active               boolean NOT NULL DEFAULT true,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_subscription_plans__code UNIQUE (code),
    CONSTRAINT ck_subscription_plans__code_format
        CHECK (code ~ '^[a-z][a-z0-9_]{1,39}$'),
    CONSTRAINT ck_subscription_plans__price CHECK (price_cents >= 0),
    CONSTRAINT ck_subscription_plans__currency
        CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_subscription_plans__billing_period
        CHECK (billing_period IN ('monthly', 'yearly', 'lifetime')),
    CONSTRAINT ck_subscription_plans__trial CHECK (trial_days BETWEEN 0 AND 90),
    CONSTRAINT ck_subscription_plans__features_object
        CHECK (jsonb_typeof(features) = 'object'),
    CONSTRAINT ck_subscription_plans__features_schema
        CHECK (features_schema_version >= 1)
);

CREATE TABLE user_subscriptions (
    id                     uuid PRIMARY KEY,
    user_id                uuid NOT NULL,
    plan_id                uuid NOT NULL,
    status                 text NOT NULL,
    current_period_start   timestamptz NOT NULL,
    current_period_end     timestamptz NOT NULL,
    cancel_at_period_end   boolean NOT NULL DEFAULT false,
    cancelled_at           timestamptz,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_user_subscriptions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_subscriptions__plan_id
        FOREIGN KEY (plan_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_subscriptions__status CHECK (status IN (
        'trialing', 'active', 'past_due', 'cancelled', 'expired')),
    CONSTRAINT ck_user_subscriptions__period
        CHECK (current_period_end > current_period_start),
    CONSTRAINT ck_user_subscriptions__cancelled_consistency
        CHECK (cancel_at_period_end = false OR cancelled_at IS NOT NULL)
);

CREATE TABLE payment_transactions (
    id                       uuid PRIMARY KEY,
    user_subscription_id     uuid,
    user_id                  uuid NOT NULL,
    provider                 text NOT NULL,
    provider_reference       text NOT NULL,
    amount_cents             integer NOT NULL,
    currency                 char(3) NOT NULL,
    status                   text NOT NULL,
    idempotency_key          text NOT NULL,
    paid_at                  timestamptz,
    raw_payload              jsonb NOT NULL DEFAULT '{}'::jsonb,
    raw_payload_schema_version smallint NOT NULL DEFAULT 1,
    created_at               timestamptz NOT NULL DEFAULT now(),
    updated_at               timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_payment_transactions__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_transactions__user_subscription_id
        FOREIGN KEY (user_subscription_id) REFERENCES user_subscriptions (id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_payment_transactions__idempotency_key
        UNIQUE (idempotency_key),
    CONSTRAINT uq_payment_transactions__provider_reference
        UNIQUE (provider, provider_reference),
    CONSTRAINT ck_payment_transactions__provider CHECK (provider IN (
        'stripe', 'xendit', 'midtrans', 'manual')),
    CONSTRAINT ck_payment_transactions__status CHECK (status IN (
        'pending', 'succeeded', 'failed', 'refunded')),
    CONSTRAINT ck_payment_transactions__amount CHECK (amount_cents >= 0),
    CONSTRAINT ck_payment_transactions__currency
        CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_payment_transactions__paid_consistency
        CHECK (status <> 'succeeded' OR paid_at IS NOT NULL),
    CONSTRAINT ck_payment_transactions__raw_payload_object
        CHECK (jsonb_typeof(raw_payload) = 'object'),
    CONSTRAINT ck_payment_transactions__raw_payload_schema
        CHECK (raw_payload_schema_version >= 1)
);

CREATE TABLE entitlements (
    id                   uuid PRIMARY KEY,
    user_id              uuid NOT NULL,
    feature_code         text NOT NULL,
    source               text NOT NULL,
    user_subscription_id uuid,
    granted_at           timestamptz NOT NULL DEFAULT now(),
    expires_at           timestamptz,
    revoked_at           timestamptz,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT fk_entitlements__user_id
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_entitlements__user_subscription_id
        FOREIGN KEY (user_subscription_id) REFERENCES user_subscriptions (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_entitlements__feature_code_format
        CHECK (feature_code ~ '^[a-z][a-z0-9_.]{2,63}$'),
    CONSTRAINT ck_entitlements__source CHECK (source IN (
        'subscription', 'admin_grant', 'promotion', 'trial')),
    CONSTRAINT ck_entitlements__expiry_after_grant
        CHECK (expires_at IS NULL OR expires_at > granted_at)
);
```

### 10.10 Domain Sync

`client_events` sudah didefinisikan di §6.5. Ia adalah satu-satunya tabel di domain ini:
tidak ada tabel "state klien" karena server tidak pernah menyimpan state final perangkat.
Klien bertanggung jawab menyimpan state lokalnya sendiri dan mengirimkan **fakta**;
server membangun state otoritatif.

---

## 11. Security Consideration

### 11.1 Otorisasi selalu di backend

Skema tidak menyimpan "izin tampilan". `user_roles` + `role_permissions` adalah sumber
kebenaran permission, dan pemeriksaannya dilakukan di layer application/authorization,
bukan dengan menyembunyikan tombol di UI (dilarang `AGENTS.md` §2).

### 11.2 Rahasia tidak pernah disimpan mentah

| Data | Yang disimpan | Yang tidak disimpan |
| --- | --- | --- |
| Password | `users.password_hash` (Argon2id) | password mentah |
| Session | `sessions.token_hash` (SHA-256) | token sesi |
| Refresh token | `refresh_tokens.token_hash` (SHA-256) | token refresh |
| Verifikasi email | `email_verifications.token_hash` | token tautan |
| Reset password | `password_reset_tokens.token_hash` | token tautan |
| Device push | `device_tokens.token` (perlu mentah untuk FCM/APNs) | — |

`device_tokens.token` adalah pengecualian yang tidak dapat dihindari karena provider push
membutuhkan nilai aslinya. Karena itu token push diperlakukan sebagai data sensitif:
tidak boleh muncul di log, dan hanya dapat dibaca oleh worker notifikasi. Rekomendasi
enkripsi at-rest di level disk/backup dicatat di `docs/08-security/privacy.md`.

### 11.3 Penghapusan data pengguna

Karena `xp_transactions.user_id` memakai `ON DELETE RESTRICT`, `DELETE FROM users` akan
gagal bila pengguna punya riwayat XP. Prosedur yang benar untuk permintaan penghapusan
data:

1. Soft delete: `UPDATE users SET status='deleted', deleted_at=now()`.
2. Anonimisasi PII: `email` diganti nilai sintetis unik, `password_hash` dikosongkan,
   `user_profiles` dibersihkan, `device_tokens` dicabut.
3. Ledger XP **dipertahankan** dengan `user_id` yang masih ada (baris pengguna tidak
   dihapus), sehingga total dan audit tetap konsisten.

Pendekatan ini menjaga integritas agregat dan audit sekaligus memenuhi tujuan
penghapusan data pribadi. Detail prosedural ada di `docs/08-security/privacy.md`.

### 11.4 Data pihak ketiga

`payment_transactions.raw_payload` dapat memuat PII dari provider pembayaran. Aturan:
hanya field yang diperlukan untuk rekonsiliasi yang disimpan; payload mentah penuh
disimpan di provider, bukan di sini. Kolom ini dikecualikan dari ekspor analitik.

### 11.5 Jawaban benar tidak boleh bocor

`exercise_options.is_correct` dan `exercises.config` (yang dapat memuat kunci jawaban)
hanya boleh dibaca oleh service penilaian server. Repository untuk endpoint learner wajib
memilih kolom secara eksplisit. `SELECT *` dilarang bukan hanya karena performa, tetapi
karena alasan kebocoran ini.

### 11.6 Audit log tidak dapat diubah pelaku

`audit_logs` menolak `UPDATE` dan `DELETE` lewat trigger. Aplikasi sebaiknya juga
menggunakan role database terpisah untuk aplikasi yang tidak memiliki hak `DELETE` pada
tabel ini (dibahas di `docs/10-devops/production-deployment.md`).

---

## 12. Seed Data dan Pemisahan dari Produksi

### 12.1 Prinsip

Seed hanya untuk **development, test, dan preview**. Tidak ada jalur yang menjalankan
seed pada database produksi.

### 12.2 Tiga lapis pemisahan

| Lapis | Mekanisme |
| --- | --- |
| Konfigurasi | Skrip seed menolak berjalan bila `APP_ENV=production` |
| Database | `schema_meta.ck_schema_meta__seed_only_non_prod` menolak pencatatan dataset seed di `staging`/`production` |
| Migration | Seed **tidak** ditulis di file migration; ia berada di `fixtures/`, terpisah dari `migrations/` |

Alasan seed tidak boleh menjadi migration: migration berjalan otomatis di setiap
environment termasuk produksi. Menaruh data contoh di sana berarti data itu ikut terpasang
di produksi — pelanggaran langsung terhadap larangan "dummy data di produksi"
(`AGENTS.md` §2).

### 12.3 Isi seed

Rincian lengkap ada di [`seed-data.md`](./seed-data.md): 8 bahasa, kerangka level
(CEFR + JLPT/TOPIK/HSK sebagai kerangka **terpisah**), role & permission default, satu
akun admin development, serta satu kursus contoh minimal.

---

## 13. Anti-Pattern yang Sengaja Dihindari

| Anti-pattern | Alasan dihindari | Yang dipakai |
| --- | --- | --- |
| `uuid` v4 acak untuk PK tabel besar | Fragmentasi B-tree pada penyisipan | UUID v7 dari aplikasi |
| `timestamp without time zone` | Tidak ada zona; bug lintas region | `timestamptz` + database UTC |
| FK tanpa `ON DELETE` | Perilaku default `NO ACTION` tidak didokumentasikan dan sering salah | Klausa eksplisit di semua FK |
| Enum PostgreSQL (`CREATE TYPE`) | Sulit dievolusikan dalam transaksi | `text` + `CHECK` |
| `SELECT *` di repository | Performa + kebocoran `is_correct` | Kolom eksplisit |
| Tabel EAV untuk progres | Query agregasi menjadi lambat dan tidak dapat diindeks | Kolom nyata + tabel agregat |
| Menyimpan XP sebagai kolom yang diedit langsung | Tidak dapat diaudit; rawan manipulasi | Ledger append-only + agregat turunan |
| JSONB untuk data yang perlu di-join | Tidak dapat di-constraint, sulit diindeks | Tabel ternormalisasi |
| Kolom `monthly_1`, `monthly_2`, … | Skema tidak terbatas | Baris per periode |
| Soft delete tanpa partial index | Index tetap memuat baris mati | `WHERE deleted_at IS NULL` |
| Denormalisasi tanpa constraint | Nilai dapat menyimpang diam-diam | FK komposit penjaga konsistensi |
| `numeric` untuk persentase yang sering dijumlahkan | Lebih mahal dari yang diperlukan | `integer` basis poin |
| Menyimpan state final dari client offline | Dapat dimanipulasi | Event + idempotency key |

---

## 14. Dependency

| Dependency | Versi | Peran dalam dokumen ini |
| --- | --- | --- |
| PostgreSQL | 17 | Semua fitur DDL yang dipakai (`UNIQUE NULLS NOT DISTINCT`, generated column, partial index, `jsonb`, `inet`, `text[]`) tersedia di versi ini |
| SQLx | 0.9.1 | Eksekusi migration (`sqlx::migrate!`), tipe `uuid`/`jsonb`/`chrono` |
| `uuid` crate | fitur `std` + `v7` | Pembuatan `Uuid::now_v7()` |
| `chrono` | via SQLx | Pemetaan `DateTime<Utc>` ↔ `timestamptz` |
| Valkey/Redis | 8 | Cache & antrean yang boleh hilang — **bukan** sumber kebenaran data di dokumen ini |

Catatan versi: `uuidv7()` **tidak** tersedia di PostgreSQL 17 (baru ada di PostgreSQL 18).
`gen_random_uuid()` (v4) tersedia tanpa ekstensi sejak PostgreSQL 13, tetapi sengaja
tidak dipakai untuk PK entitas.

---

## 15. Acceptance Criteria

Dokumen ini dan implementasinya dinyatakan memenuhi syarat bila:

- [ ] Semua 57 tabel pada §8 memiliki DDL konseptual di dokumen ini.
- [ ] Setiap tabel memiliki PK dan `created_at`.
- [ ] Setiap FK memiliki klausa `ON DELETE` eksplisit (dapat diperiksa: tidak ada
      `REFERENCES` tanpa `ON DELETE` di seluruh blok SQL).
- [ ] Setiap kolom `jsonb` memiliki pasangan `*_schema_version` dan `CHECK` struktural.
- [ ] Setiap kolom FK memiliki index (diperiksa terhadap `database-indexing.md` §4).
- [ ] Tabel ber-soft-delete memiliki minimal satu partial index `WHERE deleted_at IS NULL`.
- [ ] `xp_transactions` memiliki `idempotency_key` UNIQUE dan trigger append-only.
- [ ] `lesson_attempts` merujuk `lesson_versions` (bukan hanya `lessons`).
- [ ] `client_events.event_id` adalah PK.
- [ ] Tidak ada tabel/kolom yang menyatakan ekuivalensi CEFR↔JLPT↔TOPIK↔HSK.
- [ ] Nama tabel dan kolom identik dengan `entity-relationship.md`, `database-indexing.md`,
      dan `seed-data.md`.
- [x] Implementasi migration dicatat jujur di §17 (tidak mengklaim seluruh 57 tabel
      sudah dimigrasi).

---

## 16. Referensi

- PostgreSQL 17 — Tipe data: <https://www.postgresql.org/docs/17/datatype.html>
- PostgreSQL 17 — Constraints: <https://www.postgresql.org/docs/17/ddl-constraints.html>
- PostgreSQL 17 — Indexes (partial/expression): <https://www.postgresql.org/docs/17/indexes.html>
- PostgreSQL 17 — `UNIQUE NULLS NOT DISTINCT`: <https://www.postgresql.org/docs/17/sql-createtable.html>
- PostgreSQL 17 — Foreign keys & `ON DELETE`: <https://www.postgresql.org/docs/17/ddl-constraints.html#DDL-CONSTRAINTS-FK>
- PostgreSQL 17 — JSON types: <https://www.postgresql.org/docs/17/datatype-json.html>
- PostgreSQL 17 — UUID functions (`gen_random_uuid`, catatan `uuidv7` di v18): <https://www.postgresql.org/docs/17/functions-uuid.html>
- PostgreSQL 18 — UUID functions (`uuidv7`): <https://www.postgresql.org/docs/18/functions-uuid.html>
- RFC 9562 — UUID versi 7: <https://www.rfc-editor.org/rfc/rfc9562>
- SQLx — types PostgreSQL: <https://docs.rs/sqlx/latest/sqlx/postgres/types/index.html>
- `uuid` crate — `Uuid::now_v7`: <https://docs.rs/uuid/latest/uuid/struct.Uuid.html#method.now_v7>
- ADR terkait: [`../adr/0009-account-review-exercises.md`](../adr/0009-account-review-exercises.md)

---

## 17. Implementasi Migration Saat Ini

Sumber kebenaran skema aktual adalah file di `migrations/` (append-only; migration
yang sudah dijalankan tidak boleh diedit). Per 2027-01-01:

| Migration | Isi utama |
| --- | --- |
| `0001_identity.sql` | `users`, `user_profiles`, `sessions`, `refresh_tokens`, `email_verifications`; partial index soft delete dan trigger `updated_at` |
| `0002_content.sql` | `languages`, `media_assets`, `learning_paths`, `courses`, `units`, `lessons`, `lesson_versions`, `lesson_blocks`, `exercises`, `exercise_options`, `user_learning_languages` (subset konten yang dibutuhkan slice katalog/lesson) |
| `0003_progress.sql` | `course_enrollments`, `lesson_attempts`, `exercise_attempts`, `lesson_completions`, `user_activity_logs`, `xp_transactions` (append-only), `user_xp_totals`, `user_streaks` |
| `0004_account_vocabulary_review.sql` | `user_preferences`, `password_reset_tokens`, `rate_limit_counters`, `vocabulary_entries`, `user_vocabulary`, `review_cards`, `review_schedules`, `review_history` |
| `0005_lesson_illustrations.sql` | Kolom nullable `vocabulary_entries.illustration_key` dengan CHECK kebab-case 1–64 karakter (`ck_vocabulary_entries__illustration_key`); kunci ilustrasi blok disimpan opsional di `lesson_blocks.payload` (JSONB) tanpa perubahan DDL |

Detail `0004` sesuai implementasi:

- `user_preferences` menyimpan `timezone`, `daily_goal_minutes`, `new_cards_per_day`,
  `review_cards_per_day`, `ui_locale`, `theme`, `reduced_motion`, `audio_autoplay`,
  `show_romanization`; constraint `CHECK` untuk rentang/pola sama dengan validasi API.
- `password_reset_tokens` mengikuti pola token verifikasi: hanya `token_hash`
  (SHA-256), `expires_at > issued_at`, `consumed_at`; index `user_id`.
- `rate_limit_counters` (`bucket_key` PK, `window_started_at`, `request_count`)
  adalah fixed-window store sementara sampai Redis/Valkey di-wire; baris boleh
  dipangkas kapan saja.
- `vocabulary_entries` menyimpan istilah, bacaan/romanisasi, definisi + locale,
  contoh kalimat/terjemahan, `audio_media_id` (FK `SET NULL`), `created_by`
  (`SET NULL`); unique index parsial `(language_id, lower(term),
  coalesce(lower(reading), '')) WHERE deleted_at IS NULL`.
- `user_vocabulary` unik per `(user_id, vocabulary_entry_id)` selama belum dihapus;
  `source` ∈ `lesson|manual|import`; `mastery_level` 0–5.
- `review_cards` menyimpan state SM-2 (`ease_factor` 1.30–3.00, `interval_days`
  0–3650, `repetitions`, `lapses`, `due_at`, `last_reviewed_at`, `suspended_at`)
  dengan index parsial `(user_id, due_at) WHERE suspended_at IS NULL`.
- `review_schedules` materialisasi jadwal harian dengan constraint
  `due_date = (due_at AT TIME ZONE 'UTC')::date` dan unique `(review_card_id, due_date)`.
- `review_history` append-only (trigger `prevent_mutation()` pada `UPDATE`/`DELETE`)
  menyimpan grade 0–5, `response_ms`, interval/ease sebelum-sesudah, dan index
  `(user_id, reviewed_at DESC)`.
- Trigger `set_updated_at()` dipasang pada `user_preferences`,
  `vocabulary_entries`, `user_vocabulary`, `review_cards`, `review_schedules`.

Detail `0005` sesuai implementasi
([ADR-0010](../adr/0010-illustrations-rtl-content.md)):

- `vocabulary_entries.illustration_key text NULL` dengan constraint
  `ck_vocabulary_entries__illustration_key` (pola kebab-case
  `^[a-z0-9]+(-[a-z0-9]+)*$`, panjang 1–64 karakter). Kolom mutable sehingga seed
  dapat mengisi/meng-backfill kunci; migration lama tidak diedit.
- `lesson_blocks.payload` boleh memuat `illustration_key` di samping `entry_ids`
  yang sudah ada (tanpa DDL baru karena payload JSONB). Kunci adalah referensi
  logis ke katalog SVG lokal `apps/web`, bukan FK ke `media_assets`.
- Tidak ada tabel atau indeks baru.

Deviasi yang disepakati terhadap draf konseptual dan dicatat di
[ADR-0009](../adr/0009-account-review-exercises.md):

1. `user_preferences.timezone` ditambahkan agar target/streak/review mengikuti
   kalender lokal learner.
2. Rate limiter auth memakai `rate_limit_counters` di PostgreSQL, bukan
   Redis/Valkey, sampai adapter cache benar-benar terpasang.
3. `vocabulary_entries.level_id` dihilangkan karena `language_levels` belum ada
   (kebijakan sama dengan `courses.level_id` di migration 0002).
4. `new_cards_per_day` disimpan sebagai preferensi tetapi belum memisahkan antrean
   kartu baru vs review.

Seed development (`fixtures/seed_dev.sql`) **tidak** berada di migration dan tidak
pernah dijalankan otomatis di produksi; seed berisi akun demo, 3 bahasa
(Jepang, Korea, Arab), 3 kursus, 11 pelajaran, kosakata terstruktur dengan
`illustration_key`, dan exercise hingga `0738`.
