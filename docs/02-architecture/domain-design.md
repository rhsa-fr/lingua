# Domain Design — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/domain-design.md` |
| Versi | 1.0 (Phase 1 — Documentation First) |
| Tanggal | 2026-12-07 (Asia/Jakarta) |
| Status | **Direncanakan — belum ada kode domain** |
| Keputusan terkait | D-08 (SM-2), ADR-0001 (domain bebas framework) |

> **Pernyataan status.** Dokumen ini mendefinisikan model domain yang **akan
> diimplementasikan** di `crates/domain`. Belum ada satu pun tipe di bawah yang ada
> di disk. Semua contoh kode bertanda *RENCANA*.
>
> Dokumen ini **bukan** skema database. Pemetaan entity → tabel dibahas di
> `docs/03-database/*`. Di sini yang dibahas adalah *aturan* dan *invariant*, bukan
> kolom.

---

## 1. Tujuan

1. Menetapkan **bounded context** dan batas kepemilikan data antar modul, sehingga
   tidak ada dua modul yang menulis tabel yang sama.
2. Mendefinisikan **aggregate root**, entity, dan value object beserta **invariant**
   yang harus selalu benar — dan karenanya dapat diuji sebagai unit test murni.
3. Menetapkan **bahasa ubiquitous** proyek, agar istilah di kode, API, dan dokumen
   konsisten.
4. Menjadi rujukan tunggal untuk `docs/03-database/*` (pemetaan ke tabel) dan
   `docs/07-learning-engine/*` (algoritma).

**Ruang lingkup:** model domain, invariant, relasi antar aggregate, event domain.
**Di luar ruang lingkup:** DDL/tabel/index (database), bentuk DTO/JSON (api-contracts),
algoritma SRS rinci (learning engine), permission matrix (security).

---

## 2. Prinsip Model Domain

| # | Prinsip | Konsekuensi |
| --- | --- | --- |
| DM-1 | **Domain bebas I/O** | Tidak ada `sqlx`, `axum`, `dioxus`, `tokio`, atau `reqwest` di `crates/domain`. |
| DM-2 | **Waktu sebagai parameter** | Tidak ada `Utc::now()` di dalam domain. Waktu selalu di-inject. |
| DM-3 | **Invariant dijaga tipe** | Value object memvalidasi di konstruktor; tipe tidak valid tidak dapat dibuat. |
| DM-4 | **Satu aggregate, satu transaksi** | Satu use case memodifikasi satu aggregate root; koordinasi lintas aggregate di Application. |
| DM-5 | **ID bertipe** | `CourseId`, `LessonId`, `UserId` — bukan `Uuid` telanjang, bukan `String`. |
| DM-6 | **Error bertipe** | `thiserror`; tidak ada `anyhow` di domain. |
| DM-7 | **Immutable by default** | Mutasi lewat method yang memvalidasi, bukan field publik. |

**Rasional DM-2.** Ini bukan formalisme. Streak, jadwal review, dan masa berlaku token
semua bergantung pada "sekarang". Bila domain membaca jam sistem, setiap test menjadi
bergantung waktu dan akan flaky (gagal pada pergantian hari, lulus pada hari lain).
Dengan `now: DateTime<Utc>` sebagai parameter, test menjadi deterministik dan batas
hari dapat diuji tanpa menunggu tengah malam.

---

## 3. Peta Bounded Context

```mermaid
flowchart TB
    subgraph CORE["Core Domain — keunggulan produk"]
        LEARNING["Learning<br/>attempt, scoring, progress"]
        REVIEW["Review (SRS)<br/>jadwal pengulangan"]
        ENGINE["Learning Engine<br/>lesson, exercise, scoring rules"]
    end

    subgraph SUPPORT["Supporting Domain"]
        CATALOG["Catalog<br/>language, course, unit, lesson"]
        VOCAB["Vocabulary<br/>entri & koleksi user"]
        CONTENT["Content<br/>versi, workflow, review"]
        GAME["Gamification<br/>XP, streak, achievement"]
    end

    subgraph GENERIC["Generic Domain"]
        IDENTITY["Identity<br/>user, sesi, role"]
        NOTIF["Notification<br/>email, push, preferensi"]
    end

    CONTENT -->|"menerbitkan"| CATALOG
    LEARNING -->|"membaca lesson"| CATALOG
    LEARNING -->|"mencatat XP"| GAME
    LEARNING -->|"menjadwalkan"| REVIEW
    REVIEW -->|"memakai"| VOCAB
    VOCAB -->|"merujuk"| CATALOG
    IDENTITY -.->|"subject"| LEARNING
    IDENTITY -.->|"subject"| VOCAB
    NOTIF -.->|"dipicu oleh"| GAME
    NOTIF -.->|"dipicu oleh"| REVIEW
```

**Pembacaan diagram.** Garis padat = ketergantungan searah yang diizinkan (lewat API
publik crate atau port). `Identity` dan `Notification` bersifat generik: keduanya
tidak bergantung pada domain inti, dan domain inti hanya merujuk `UserId` sebagai
nilai, bukan bergantung pada aggregate `User` secara utuh — ini menjaga agar
`learning` tidak perlu memuat seluruh model user.

**Kenapa `Catalog` dipisah dari `Content`.** `Catalog` menjawab "apa yang tersedia
untuk dipelajari" (struktur yang stabil, dibaca sangat sering). `Content` menjawab
"bagaimana materi itu dibuat dan disetujui" (workflow, versi, draft, review). Beban
baca dan laju perubahannya berbeda jauh; mencampurnya akan membuat setiap draft editor
berisiko mengganggu jalur baca learner.

---

## 4. Bahasa Ubiquitous

| Istilah | Definisi | **Bukan** |
| --- | --- | --- |
| **Language** | Bahasa target yang dipelajari (mis. `ja`, `en`). | Locale UI. |
| **Course** | Kumpulan unit untuk satu bahasa pada satu tingkat. | Satu pelajaran. |
| **Unit** | Bab dalam course; mengelompokkan lesson. | — |
| **Lesson** | Satu pelajaran yang dapat diselesaikan; punya versi terbit. | Attempt. |
| **Exercise** | Satu soal di dalam lesson. | Lesson. |
| **Attempt** | Satu percobaan mengerjakan lesson atau exercise oleh user. | Completion. |
| **Completion** | Fakta bahwa user telah menuntaskan lesson (idempoten per versi). | Attempt (bisa banyak attempt, satu completion). |
| **Enrollment** | Keikutsertaan user dalam sebuah course. | Subscription (monetisasi). |
| **Vocabulary Entry** | Kata/frasa yang dipelajari user beserta statusnya. | Kamus global. |
| **Review Card** | Unit yang dijadwalkan ulang oleh SRS. | Vocabulary entry itu sendiri. |
| **XP** | Poin yang diperoleh dari aktivitas **yang divalidasi server**. | Klaim klien. |
| **Streak** | Jumlah hari berurutan dengan aktivitas, dihitung pada timezone user. | Sesi login. |
| **Content Revision** | Satu versi draft dari entity konten. | Terbit. |
| **Publish** | Aksi mengubah revision menjadi versi aktif yang dapat dipelajari. | Save draft. |

---

## 5. Context: Identity

**Tanggung jawab:** identitas user, kredensial, sesi, dan keanggotaan role.
**Bukan tanggung jawab:** permission checking per-resource (ada di `authorization`).

### 5.1 Aggregate: `User`

```mermaid
classDiagram
    class User {
        +UserId id
        +Email email
        +PasswordHash password_hash
        +DisplayName display_name
        +UserStatus status
        +EmailVerificationState email_verified
        +DateTime~Utc~ created_at
        +DateTime~Utc~ updated_at
        +change_email(Email, now) Result
        +verify_email(now) Result
        +change_password(PasswordHash, now) Result
        +suspend(reason, now) Result
        +reactivate(now) Result
        +can_authenticate() bool
    }
    class Email {
        <<value object>>
        +parse(&str) Result~Email~
        +as_str() &str
    }
    class PasswordHash {
        <<value object>>
        +from_argon2_phc(&str) Result~PasswordHash~
        +as_phc_str() &str
    }
    class DisplayName {
        <<value object>>
        +parse(&str) Result~DisplayName~
    }
    class UserStatus {
        <<enumeration>>
        PendingVerification
        Active
        Suspended
        Deleted
    }
    User *-- UserId
    User *-- Email
    User *-- PasswordHash
    User *-- DisplayName
    User *-- UserStatus
```

### 5.2 Invariant `User`

| ID | Invariant | Ditegakkan oleh |
| --- | --- | --- |
| INV-ID-1 | `email` selalu ternormalisasi (trim + lowercase) dan valid. | Konstruktor `Email::parse` |
| INV-ID-2 | `password_hash` selalu format PHC Argon2id yang valid. | `PasswordHash::from_argon2_phc` |
| INV-ID-3 | User berstatus `Suspended` atau `Deleted` **tidak dapat** autentikasi. | `can_authenticate()` |
| INV-ID-4 | `email_verified` tidak dapat kembali ke belum-terverifikasi. | `verify_email` hanya satu arah |
| INV-ID-5 | `display_name` panjangnya 2..=64 karakter setelah trim, tanpa karakter kontrol. | `DisplayName::parse` |
| INV-ID-6 | Perubahan status tercatat waktunya (`updated_at` monoton). | Method mutasi |

**Catatan INV-ID-2.** Domain hanya menerima hash yang **sudah** berbentuk PHC. Domain
**tidak** melakukan hashing — itu tugas `crates/authentication` (butuh `spawn_blocking`
dan params dari env). Pemisahan ini menjaga domain tetap murni dan dapat diuji tanpa
Argon2 (yang mahal).

### 5.3 Entity: `Session`

| Field | Tipe | Catatan |
| --- | --- | --- |
| `id` | `SessionId` | UUID |
| `user_id` | `UserId` | |
| `issued_at` | `DateTime<Utc>` | |
| `expires_at` | `DateTime<Utc>` | |
| `revoked_at` | `Option<DateTime<Utc>>` | |

**Invariant:** `expires_at > issued_at`; sesi dengan `revoked_at.is_some()` tidak valid
untuk autentikasi; `is_valid(now)` = belum kedaluwarsa **dan** belum dicabut.

---

## 6. Context: Catalog

**Tanggung jawab:** struktur materi yang dapat dipelajari dan status publikasinya.
**Bukan tanggung jawab:** isi/konten mentah exercise (ada di `Content`), progres user
(ada di `Learning`).

### 6.1 Hierarki

```mermaid
classDiagram
    class Language {
        +LanguageCode code
        +LocalizedName name
        +ScriptDirection direction
        +bool is_active
    }
    class Course {
        +CourseId id
        +LanguageCode language
        +CefrLevel level
        +Slug slug
        +LocalizedName title
        +PublishState state
    }
    class Unit {
        +UnitId id
        +CourseId course_id
        +u16 ordinal
        +LocalizedName title
    }
    class Lesson {
        +LessonId id
        +UnitId unit_id
        +u16 ordinal
        +Slug slug
        +LocalizedName title
        +LessonVersionRef active_version
        +PublishState state
        +u16 estimated_minutes
    }
    Language "1" --> "*" Course
    Course "1" --> "*" Unit
    Unit "1" --> "*" Lesson
```

### 6.2 Value objects penting

| Value object | Aturan validasi | Alasan |
| --- | --- | --- |
| `LanguageCode` | BCP-47 primer (`id`, `en`, `ja`, `ko`, `zh`, `de`, `fr`, `es`), lowercase, 2–3 huruf. | Konsisten dengan i18n; tidak menerima string bebas. |
| `CefrLevel` | Salah satu `A1`,`A2`,`B1`,`B2`,`C1`,`C2`. | Framework CEFR untuk bahasa Eropa. |
| `Slug` | `^[a-z0-9]+(-[a-z0-9]+)*$`, 1–80 karakter, unik per parent. | URL stabil, aman, tanpa encoding aneh. |
| `Ordinal` | `>= 1`, unik dalam parent. | Urutan deterministik. |

> ⚠️ **Batasan CEFR yang harus dinyatakan.** CEFR adalah kerangka untuk bahasa
> Eropa. JLPT (Jepang), TOPIK (Korea), dan HSK (Mandarin) adalah framework **berbeda**
> dengan jumlah level dan makna yang berbeda. Model ini memakai `CefrLevel` sebagai
> tingkat **internal yang seragam**, dengan pemetaan eksplisit ke framework asli yang
> disimpan terpisah. **Tidak boleh** menyatakan "JLPT N5 setara CEFR A1" sebagai fakta
> tanpa catatan bahwa itu pemetaan internal produk, bukan kesetaraan resmi.
> Detail pemetaan ada di `docs/03-database/seed-data.md`.

### 6.3 Invariant Catalog

| ID | Invariant |
| --- | --- |
| INV-CAT-1 | `LanguageCode` yang sama tidak boleh punya dua `Course` dengan `slug` identik. |
| INV-CAT-2 | `ordinal` `Unit` unik dalam satu `Course`. |
| INV-CAT-3 | `ordinal` `Lesson` unik dalam satu `Unit`. |
| INV-CAT-4 | `Lesson` berstatus `Published` **wajib** menunjuk `active_version` yang ada dan juga `Published`. |
| INV-CAT-5 | `Lesson` berstatus `Draft` **tidak boleh** muncul dalam query learner. |
| INV-CAT-6 | `estimated_minutes` berada pada rentang 1..=180. |

**INV-CAT-4 adalah invariant paling penting di context ini.** Ia mencegah kondisi
"lesson published tanpa konten" — halaman yang tampil di katalog tetapi gagal dirender
saat dibuka. Karena `active_version` adalah bagian dari aggregate `Lesson`, aturan ini
dapat diperiksa tanpa memuat seluruh isi lesson.

---

## 7. Context: Content

**Tanggung jawab:** versi konten, siklus draft → review → publish, blok dan exercise.
**Bukan tanggung jawab:** progres user, penjadwalan review.

### 7.1 Workflow publikasi

```mermaid
stateDiagram-v2
    [*] --> Draft: dibuat editor
    Draft --> InReview: submit_for_review
    InReview --> Draft: request_changes
    InReview --> Approved: approve (reviewer)
    Approved --> Published: publish (admin)
    Draft --> Archived: discard
    Approved --> Archived: discard
    Published --> Archived: unpublish
    Archived --> [*]

    note right of InReview
        Hanya reviewer dengan
        permission yang boleh approve.
        Penulis tidak boleh
        menyetujui karyanya sendiri.
    end note
```

**Aturan separation of duties:** editor yang membuat draft **tidak boleh** menjadi
reviewer yang menyetujui draft tersebut. Ini invariant yang ditegakkan di domain
(`ContentRevision::approve(approver_id)` gagal bila `approver_id == author_id`),
bukan hanya disembunyikan di UI.

### 7.2 Entity utama

| Entity | Peran | Catatan |
| --- | --- | --- |
| `ContentRevision` | Versi draft/terbit dari entity konten. | Immutable setelah `Published`. |
| `LessonBlock` | Potongan materi (teks, audio, gambar, tabel). | Urutan eksplisit. |
| `Exercise` | Soal dengan tipe dan konfigurasi. | Konfigurasi JSONB **berversi**. |

### 7.3 Tipe exercise

| Tipe | Data minimum | Penilaian |
| --- | --- | --- |
| `MultipleChoice` | Prompt, opsi (≥2), satu/lebih jawaban benar. | Eksak terhadap kunci. |
| `FillInBlank` | Prompt dengan blank, daftar jawaban diterima, normalisasi. | Normalisasi lalu bandingkan. |
| `Translation` | Prompt sumber, jawaban acuan, aturan kemiripan. | Butuh strategi (lihat §14). |
| `Listening` | Media ref, pertanyaan, kunci. | Seperti MC/fill. |
| `Pronunciation` | Media ref, teks target, provider. | Bergantung provider eksternal. |

### 7.4 Invariant Content

| ID | Invariant |
| --- | --- |
| INV-CON-1 | `ContentRevision` yang `Published` **immutable**; perubahan = revisi baru. |
| INV-CON-2 | `approve` gagal bila `approver_id == author_id`. |
| INV-CON-3 | Transisi status hanya melalui method; tidak ada setter status bebas. |
| INV-CON-4 | `MultipleChoice` wajib punya ≥ 2 opsi dan ≥ 1 kunci benar; kunci harus subset opsi. |
| INV-CON-5 | `FillInBlank` wajib punya ≥ 1 jawaban diterima yang tidak kosong setelah normalisasi. |
| INV-CON-6 | Konfigurasi exercise ber-JSONB **wajib** menyertakan `schema_version` yang dikenali. |
| INV-CON-7 | `LessonBlock` `ordinal` unik dalam satu revisi. |

**INV-CON-6 dan mengapa penting.** `AGENTS.md` §8 mengizinkan JSONB hanya untuk data
yang benar-benar fleksibel, dengan syarat **versi schema + validasi**. Tanpa
`schema_version`, perubahan bentuk konfigurasi exercise akan membuat soal lama tidak
dapat dinilai — dan itu baru ketahuan ketika user mengerjakannya. Versi eksplisit
memungkinkan migrasi bertahap dan penolakan yang aman.

---

## 8. Context: Learning

**Tanggung jawab:** enrollment, attempt, completion, progress, dan aturan scoring.
**Bukan tanggung jawab:** menghitung XP (Gamification), menjadwalkan review (Review).

### 8.1 Aggregate: `Enrollment` dan `LessonAttempt`

```mermaid
classDiagram
    class Enrollment {
        +EnrollmentId id
        +UserId user_id
        +CourseId course_id
        +EnrollmentStatus status
        +DateTime~Utc~ enrolled_at
        +Option~DateTime~Utc~~ completed_at
        +complete(now) Result
        +pause(now) Result
        +resume(now) Result
    }
    class LessonAttempt {
        +AttemptId id
        +UserId user_id
        +LessonId lesson_id
        +LessonVersionId version_id
        +EventId event_id
        +AttemptStatus status
        +Score score
        +DateTime~Utc~ started_at
        +Option~DateTime~Utc~~ submitted_at
        +submit(AnswerSet, ScoringPolicy, now) Result~AttemptOutcome~
    }
    class Score {
        <<value object>>
        +u16 correct
        +u16 total
        +percentage() f32
        +is_passing(threshold) bool
    }
    class EventId {
        <<value object>>
        +parse(&str) Result~EventId~
    }
    Enrollment *-- EnrollmentStatus
    LessonAttempt *-- Score
    LessonAttempt *-- EventId
```

### 8.2 Idempotency lewat `EventId`

`LessonAttempt` membawa `event_id` yang dibuat klien. Server menyimpan attempt pertama
untuk `(user_id, event_id)`; pengiriman ulang dengan `event_id` sama mengembalikan
**hasil yang sama** tanpa efek samping tambahan.

**Mengapa ini invariant domain, bukan sekadar detail HTTP.** Retry jaringan adalah
kejadian normal di mobile. Tanpa idempotency, satu submit yang ter-retry dapat
menghasilkan XP ganda dan progress yang melompat. Karena itu aturan ini harus berada di
domain/application, dapat diuji, dan tidak bergantung pada header HTTP tertentu.

### 8.3 Invariant Learning

| ID | Invariant |
| --- | --- |
| INV-LRN-1 | `LessonAttempt` hanya dapat dibuat untuk lesson yang `Published` **dan** sudah di-enroll user-nya. |
| INV-LRN-2 | `submit` pada attempt yang sudah `Submitted` **tidak** mengubah state (idempoten). |
| INV-LRN-3 | `Score.correct <= Score.total`, keduanya non-negatif. |
| INV-LRN-4 | `LessonCompletion` unik per `(user_id, lesson_id, version_id)`; attempt kedua tidak menambah completion. |
| INV-LRN-5 | Satu `event_id` hanya menghasilkan satu efek samping (XP, progress). |
| INV-LRN-6 | `submitted_at >= started_at`. |
| INV-LRN-7 | Progress tidak pernah menurun akibat submit ulang pada versi yang sama. |
| INV-LRN-8 | `Enrollment.complete` hanya bila seluruh lesson wajib selesai. |

**INV-LRN-2 secara eksplisit menolak "last write wins".** Attempt yang sudah final
adalah fakta historis. Membiarkannya ditimpa berarti user dapat mengubah jawaban
setelah melihat skor — persis manipulasi yang harus dicegah oleh prinsip
server-authoritative.

### 8.4 Penilaian: di mana logikanya

| Aspek | Lokasi | Alasan |
| --- | --- | --- |
| Bandingkan jawaban dengan kunci | `learning-engine` (murni) | Dapat diuji tanpa DB. |
| Ambang lulus per lesson | `Lesson` (Catalog) | Bagian dari definisi materi. |
| Efek XP | `Gamification` lewat port | Kepemilikan XP ada di modul lain. |
| Penjadwalan review | `Review` lewat port | Dijadwalkan setelah completion. |

Application mengoordinasikan keempatnya dalam satu transaksi, tetapi **aturan**-nya
tetap tinggal di modul pemiliknya.

---

## 9. Context: Vocabulary

**Tanggung jawab:** kata/frasa yang dipelajari user, status penguasaan, koleksi
pribadi.
**Bukan tanggung jawab:** penjadwalan pengulangan (Review), definisi materi (Catalog).

```mermaid
classDiagram
    class VocabularyEntry {
        +VocabularyEntryId id
        +UserId user_id
        +LanguageCode language
        +Lemma lemma
        +Option~String~ translation
        +VocabularyStatus status
        +MasteryLevel mastery
        +DateTime~Utc~ first_seen_at
        +DateTime~Utc~ last_seen_at
        +u32 encounters
        +record_encounter(now) Result
        +promote(now) Result
        +demote(now) Result
    }
    class VocabularyStatus {
        <<enumeration>>
        New
        Learning
        Known
        Ignored
    }
    class MasteryLevel {
        <<enumeration>>
        None
        Recognized
        Recalled
        Productive
    }
    VocabularyEntry *-- VocabularyStatus
    VocabularyEntry *-- MasteryLevel
```

| ID | Invariant |
| --- | --- |
| INV-VOC-1 | `lemma` tidak kosong setelah trim; dinormalisasi sesuai bahasa (case folding). |
| INV-VOC-2 | Satu user tidak punya dua entri dengan `(language, lemma)` sama. |
| INV-VOC-3 | `encounters` monoton naik, tidak pernah diturunkan. |
| INV-VOC-4 | `last_seen_at >= first_seen_at`. |
| INV-VOC-5 | Entri `Ignored` tidak dijadwalkan untuk review. |

**Catatan INV-VOC-2.** Normalisasi `lemma` bergantung bahasa: Jepang tidak punya
case folding bermakna, sementara Jerman punya (dan `ß` → `ss` bergantung strategi).
Karena itu normalisasi adalah **strategi per bahasa**, bukan `to_lowercase()` global.
Menyamakan semua bahasa akan menggabungkan kata yang seharusnya berbeda.

---

## 10. Context: Review (Spaced Repetition)

**Tanggung jawab:** kartu review dan penjadwalannya. Baseline **SM-2** (D-08).
**Bukan tanggung jawab:** isi kosakata (Vocabulary), perhitungan XP (Gamification).

### 10.1 Rumus SM-2 baseline

Untuk kualitas jawaban `q ∈ {0,1,2,3,4,5}`:

```text
Jika q < 3:
    repetitions := 0
    interval    := 1 hari
Selain itu:
    jika repetitions = 0: interval := 1
    jika repetitions = 1: interval := 6
    selain itu:          interval := round(previous_interval × ease)

    repetitions := repetitions + 1

ease := ease + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02))
ease := clamp(ease, 1.3, 2.5)
next_review_at := today + interval hari
```

**Catatan jujur:** ini SM-2, **bukan FSRS**. FSRS menjanjikan retensi lebih baik
tetapi memerlukan data review nyata dan pelatihan parameter yang belum ada. Mengklaim
FSRS tanpa memakainya dilarang (`AGENTS.md` §2). Migrasi ke FSRS adalah ADR terpisah
dan memerlukan backfill parameter.

### 10.2 Invariant Review

| ID | Invariant |
| --- | --- |
| INV-REV-1 | `ease` selalu dalam `[1.3, 2.5]`. |
| INV-REV-2 | `interval` selalu ≥ 1 hari. |
| INV-REV-3 | `q` di luar `0..=5` ditolak, bukan dijepit diam-diam. |
| INV-REV-4 | `next_review_at >= last_review_at`. |
| INV-REV-5 | Satu kartu hanya punya satu jadwal aktif. |
| INV-REV-6 | Review untuk kartu yang sudah `Ignored` ditolak. |
| INV-REV-7 | Perhitungan bersifat murni: hasil hanya bergantung pada input, bukan jam sistem. |

**INV-REV-3 sengaja menolak penjepitan implisit.** Bila klien mengirim `q = 9`, itu
tanda bug atau manipulasi. Menjepitnya menjadi 5 menyembunyikan masalah dan memberi
user keuntungan interval. Lebih baik menolak dengan error yang jelas.

### 10.3 Contoh fungsi murni

```rust
// crates/spaced-repetition/src/sm2.rs — RENCANA
pub struct Sm2State {
    pub ease: f32,          // 1.3 ..= 2.5
    pub interval_days: u32, // >= 1
    pub repetitions: u32,
}

pub enum ReviewQuality { Again, Hard, Good, Easy } // memetakan ke q = 0..=5

pub fn schedule(state: Sm2State, quality: ReviewQuality, today: CalendarDay)
    -> Result<(Sm2State, CalendarDay), ReviewError>
{
    // Tidak ada I/O. Tidak ada Utc::now(). Deterministik.
    // ...
}
```

Karena `today` adalah parameter, test dapat memverifikasi perilaku lintas bulan,
tahun kabisat, dan zona waktu tanpa memanipulasi jam.

---

## 11. Context: Gamification

**Tanggung jawab:** ledger XP, streak, achievement.
**Bukan tanggung jawab:** memutuskan kapan user layak mendapat XP (Learning).

### 11.1 XP sebagai ledger, bukan kolom

```mermaid
classDiagram
    class XpTransaction {
        +XpTransactionId id
        +UserId user_id
        +XpSource source
        +i32 amount
        +IdempotencyKey key
        +DateTime~Utc~ occurred_at
    }
    class XpSource {
        <<enumeration>>
        LessonCompletion
        ExerciseCorrect
        ReviewCompleted
        AchievementBonus
        AdminAdjustment
    }
    class Streak {
        +UserId user_id
        +u32 current_days
        +u32 longest_days
        +Option~CalendarDay~ last_activity_day
        +record_activity(CalendarDay today, TimeZone user_tz) Result~StreakUpdate~
    }
    XpTransaction *-- XpSource
```

**Mengapa ledger, bukan kolom `total_xp`.** Kolom tunggal tidak dapat diaudit: bila
angkanya salah, tidak ada cara mengetahui sumbernya. Ledger memberi jejak perolehan,
memungkinkan koreksi dengan entri kompensasi (bukan `UPDATE` yang menghapus sejarah),
dan membuat idempotency menjadi alami — `IdempotencyKey` unik mencegah pencatatan
ganda.

**`total_xp` tetap boleh ada, tetapi sebagai turunan.** Nilai itu adalah cache yang
dapat dihitung ulang dari ledger; bila berbeda, ledger yang benar.

### 11.2 Invariant Gamification

| ID | Invariant |
| --- | --- |
| INV-GAM-1 | `XpTransaction.amount` boleh negatif hanya untuk `AdminAdjustment`. |
| INV-GAM-2 | `IdempotencyKey` unik; entri ganda ditolak. |
| INV-GAM-3 | `Streak.current_days` bertambah maksimal 1 per hari kalender (timezone user). |
| INV-GAM-4 | Aktivitas pada hari yang sama tidak menambah `current_days`. |
| INV-GAM-5 | `longest_days >= current_days`. |
| INV-GAM-6 | Streak putus (gap > 1 hari) me-reset `current_days` ke 1. |
| INV-GAM-7 | `Achievement` hanya diberikan sekali per `(user, achievement)`. |

**INV-GAM-3 dan batas hari.** "Hari" di sini adalah hari kalender pada timezone user,
bukan UTC. Dua user di zona berbeda bisa memiliki `today` yang berbeda pada saat yang
sama. Karena itu `CalendarDay` dan `TimeZone` adalah parameter eksplisit — bukan
`Utc::now().date_naive()`.

---

## 12. Context: Notification

**Tanggung jawab:** notifikasi in-app, email, push, dan preferensi user.
**Bukan tanggung jawab:** memutuskan konten promosi (produk).

| ID | Invariant |
| --- | --- |
| INV-NOT-1 | Notifikasi yang di-*opt-out* user tidak dikirim. |
| INV-NOT-2 | `device_token` unik per platform; token kedaluwarsa ditandai, bukan dihapus diam-diam. |
| INV-NOT-3 | Pengiriman bersifat *at-least-once*; konsumen wajib idempotent. |
| INV-NOT-4 | Bila kanal tidak dikonfigurasi (mis. `SMTP_HOST` kosong), status = `NotConfigured` — **bukan** `Sent`. |
| INV-NOT-5 | Isi notifikasi tidak memuat token, password, atau PII sensitif. |

**INV-NOT-4 penting secara etika engineering.** `.env.example` menyatakan bahwa bila
`SMTP_HOST` kosong, fitur terkait harus melaporkan "not configured" alih-alih
berpura-pura berhasil. Ini mencegah tim mengira verifikasi email berjalan padahal
tidak, dan mencegah user menunggu email yang tidak akan pernah datang.

---

## 13. Relasi Antar Aggregate

```mermaid
flowchart LR
    USER["User<br/>(Identity)"] --> ENROLL["Enrollment"]
    COURSE["Course<br/>(Catalog)"] --> ENROLL
    ENROLL --> ATTEMPT["LessonAttempt"]
    LESSON["Lesson<br/>(Catalog)"] --> ATTEMPT
    ATTEMPT -->|"menghasilkan"| COMPLETE["LessonCompletion"]
    COMPLETE -->|"memicu via port"| XP["XpTransaction"]
    COMPLETE -->|"memicu via port"| CARD["ReviewCard"]
    VOCABENT["VocabularyEntry"] --> CARD
    CARD -->|"menghasilkan"| REVIEWLOG["ReviewLog"]
    REVIEWLOG -->|"memicu via port"| XP
    XP -->|"memicu"| STREAK["Streak"]
    STREAK -->|"memicu"| ACH["Achievement"]
```

**Aturan referensi lintas aggregate:** aggregate hanya menyimpan **ID** aggregate lain,
tidak pernah objek utuh. `LessonAttempt` menyimpan `LessonId` dan `LessonVersionId`,
bukan `Lesson`. Ini menjaga batas transaksi tetap kecil dan menghindari pemuatan
graf objek yang tidak perlu.

---

## 14. Titik Keputusan yang Belum Ditetapkan

Bagian ini mencatat hal yang **sengaja belum diputuskan**, agar tidak dikira sudah
final. Ini juga daftar pekerjaan untuk fase berikutnya.

| # | Pertanyaan | Mengapa belum diputuskan | Di mana akan diputuskan |
| --- | --- | --- | --- |
| O-1 | Bagaimana menilai `Translation` (jawaban bebas)? | Perlu strategi kemiripan; risiko false negative tinggi. | `docs/07-learning-engine/exercise-types.md` |
| O-2 | Apakah `Pronunciation` memakai provider eksternal? | `SPEECH_EVAL_PROVIDER=disabled` secara default; butuh evaluasi biaya & privasi. | `docs/07-learning-engine/*`, `docs/08-security/privacy.md` |
| O-3 | Pemetaan JLPT/TOPIK/HSK → level internal | Butuh keputusan produk, bukan teknis. | `docs/01-product/feature-scope.md` |
| O-4 | Ambang lulus per lesson | Keputusan pedagogis. | `docs/07-learning-engine/lesson-engine.md` |
| O-5 | Kapan achievement diberikan | Butuh definisi produk. | `docs/07-learning-engine/gamification.md` |
| O-6 | Strategi normalisasi lemma per bahasa | Butuh riset linguistik per bahasa. | `docs/07-learning-engine/vocabulary-system.md` |
| O-7 | Migrasi SM-2 → FSRS | Butuh data review nyata. | ADR baru |

Menuliskan hal yang belum diputuskan lebih jujur daripada mengisi dengan asumsi yang
tampak final.

---

## 15. Contoh Konkret

**Score sebagai value object yang menjaga invariant:**

```rust
// crates/domain/src/learning/score.rs — RENCANA
use crate::error::DomainError;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Score { correct: u16, total: u16 }

impl Score {
    pub fn new(correct: u16, total: u16) -> Result<Self, DomainError> {
        if total == 0 {
            return Err(DomainError::EmptyScore);
        }
        if correct > total {
            return Err(DomainError::ScoreExceedsTotal { correct, total });
        }
        Ok(Self { correct, total })
    }

    /// Persentase 0..=100. `total` dijamin > 0 oleh konstruktor.
    pub fn percentage(self) -> f32 {
        // INVARIANT: total > 0 (dijaga `new`), sehingga pembagian aman.
        (f32::from(self.correct) / f32::from(self.total)) * 100.0
    }

    pub fn is_passing(self, threshold_percent: f32) -> bool {
        self.percentage() >= threshold_percent
    }
}
```

Perhatikan komentar `// INVARIANT:` — ini bentuk pengecualian yang diizinkan
`AGENTS.md` §5.3 untuk operasi yang tampak seperti asumsi berisiko.

**Streak dengan waktu sebagai parameter:**

```rust
// crates/domain/src/gamification/streak.rs — RENCANA
pub struct Streak { current_days: u32, longest_days: u32, last_day: Option<CalendarDay> }

pub enum StreakUpdate { Unchanged, Extended(u32), Reset(u32) }

impl Streak {
    pub fn record_activity(&mut self, today: CalendarDay) -> StreakUpdate {
        match self.last_day {
            Some(last) if last == today => StreakUpdate::Unchanged,
            Some(last) if today.is_next_day_after(last) => {
                self.current_days += 1;
                self.longest_days = self.longest_days.max(self.current_days);
                self.last_day = Some(today);
                StreakUpdate::Extended(self.current_days)
            }
            _ => {
                self.current_days = 1;
                self.longest_days = self.longest_days.max(1);
                self.last_day = Some(today);
                StreakUpdate::Reset(1)
            }
        }
    }
}
```

Karena parameter adalah `CalendarDay` (sudah dikonversi ke timezone user di
presentation/application), fungsi ini tidak pernah ambigu dan mudah diuji.

---

## 16. Dependency

| Dependency | Peran di domain |
| --- | --- |
| `uuid` | ID bertipe (`UserId`, `LessonId`, …). |
| `chrono` | `DateTime<Utc>`, `NaiveDate`. |
| `thiserror` | Error domain bertipe. |
| **Dilarang** | `dioxus`, `axum`, `sqlx`, `tokio`, `reqwest`, `serde_json` untuk logika. |

`serde` boleh diturunkan pada DTO di `api-contracts`, **bukan** pada entity domain —
agar bentuk wire tidak mengunci model internal.

---

## 17. Security Consideration

| Risiko | Mitigasi domain |
| --- | --- |
| Manipulasi Xp/progress oleh klien | Server-authoritative; klien mengirim event; XP dihitung dari ledger. |
| Replay event | `EventId` idempotent, unik per user. |
| Escalation lewat `approve` sendiri | INV-CON-2: approver ≠ author. |
| Klaim akses lintas user | Aggregate selalu membawa `UserId`; ownership dicek di use case sebelum mutasi. |
| Injeksi lewat string bebas | `Email`, `Slug`, `DisplayName`, `Lemma` divalidasi di konstruktor. |
| Transisi state liar | Status hanya berubah lewat method dengan guard. |
| Data bocor lewat error | Error domain tidak memuat data sensitif; pemetaan ke HTTP di boundary. |
| JSONB tak tervalidasi | INV-CON-6: `schema_version` wajib, tidak dikenal → tolak. |

**Batas keamanan.** Domain menjaga **invariant**, bukan **otorisasi**. "Apakah user
boleh memutasi aggregate ini" adalah pertanyaan `authorization` + use case. Domain
hanya menjamin bahwa bila mutasi terjadi, hasilnya konsisten.

---

## 18. Acceptance Criteria

- [ ] `crates/domain` tidak memuat `dioxus`, `axum`, `sqlx`, `tokio` (dibuktikan
      `cargo tree`).
- [ ] Setiap value object pada dokumen ini punya test unit yang menolak input tidak valid.
- [ ] Setiap invariant INV-* punya minimal satu test unit yang membuktikannya ditegakkan.
- [ ] Tidak ada pemanggilan `Utc::now()` / `SystemTime::now()` di dalam `crates/domain`.
- [ ] Tidak ada `unwrap()`/`expect()` di jalur produksi domain.
- [ ] Feature `approve` menolak `approver_id == author_id` (dibuktikan test).
- [ ] Submit attempt dengan `event_id` sama tidak menggandakan XP (test integrasi).
- [ ] `Sm2State` tetap dalam `ease ∈ [1.3, 2.5]` untuk seluruh `q` yang valid (property test).
- [ ] JSONB exercise dengan `schema_version` tidak dikenal ditolak.
- [ ] Notifikasi pada kanal tak terkonfigurasi berstatus `NotConfigured`, bukan `Sent`.

---

## 19. Referensi

**Internal**

- `AGENTS.md` §5 (konvensi), §8 (database & JSONB)
- `docs/00-discovery/01-repository-audit.md` D-08
- `docs/02-architecture/system-architecture.md` §8 (batas modul)
- `docs/02-architecture/folder-structure.md` §7 (isi modul domain)
- `docs/adr/0001-rust-first-architecture.md`
- `docs/03-database/*` (pemetaan entity → tabel, akan ditulis)
- `docs/07-learning-engine/*` (algoritma, akan ditulis)

**Eksternal**

- Eric Evans, *Domain-Driven Design* (2003) — aggregate, ubiquitous language.
- Vaughn Vernon, *Implementing Domain-Driven Design* (2013) — aturan aggregate kecil.
- SuperMemo 2 (SM-2) — Wozniak, 1987:
  <https://super-memory.com/english/ol/sm2.htm>
- CEFR — Council of Europe:
  <https://www.coe.int/en/web/common-european-framework-reference-languages/>
- JLPT: <https://www.jlpt.jp/e/> · TOPIK: <https://www.topik.go.kr/> ·
  HSK: <http://www.chinesetest.cn/>
- `thiserror`: <https://docs.rs/thiserror/latest/thiserror/>
