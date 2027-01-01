# Product Requirements Document (PRD) — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/01-product/product-requirements.md` |
| Versi | 1.0 |
| Tanggal | 2026-12-08 (Asia/Jakarta) |
| Pemilik | Product (docs-product) |
| Status | **Direncanakan** — belum ada kode aplikasi, belum ada fitur yang berjalan |
| Fase proyek | Phase 1 — Documentation First |
| Dokumen terkait | [`product-vision.md`](./product-vision.md) · [`user-personas.md`](./user-personas.md) · [`user-journeys.md`](./user-journeys.md) · [`feature-scope.md`](./feature-scope.md) · [`roadmap.md`](./roadmap.md) |
| Constraint normatif | [`../../AGENTS.md`](../../AGENTS.md) |

> **Pernyataan status.** Dokumen ini mendefinisikan *apa yang akan dibangun*, bukan *apa yang
> sudah ada*. Sesuai `AGENTS.md` §13 dan audit Phase 0, repository belum memiliki satu baris kode
> aplikasi. Seluruh requirement di bawah berstatus **direncanakan**. Tidak ada requirement yang
> boleh ditandai selesai sebelum ada kode + test yang membuktikannya.

---

## 1. Tujuan

PRD ini menetapkan kontrak produk yang mengikat antara Product, Engineering, dan Content:

1. **Mendefinisikan masalah dan hasil yang diinginkan** dengan bahasa yang dapat diuji, sehingga
   tim tidak membangun fitur karena asumsi.
2. **Menetapkan ruang lingkup MVP secara eksplisit** — termasuk apa yang *tidak* dibangun —
   agar Phase 2 dan seterusnya tidak melebar.
3. **Menjadi sumber tunggal untuk functional requirement (FR) dan non-functional requirement (NFR)**
   yang dipakai saat desain arsitektur (`docs/02-architecture`), skema database
   (`docs/03-database`), kontrak API (`docs/04-backend`), dan test plan (`docs/09-testing`).
4. **Menetapkan acceptance criteria terukur** sehingga "selesai" bisa diverifikasi oleh orang
   ketiga, bukan dinilai sendiri oleh yang mengerjakan.
5. **Mengunci keputusan produk awal** agar diskusi tidak berulang di tengah implementasi.

Dokumen ini **bukan** desain teknis. Keputusan arsitektur ada di `docs/adr/`, skema data di
`docs/03-database`, dan konvensi API di `docs/04-backend`.

---

## 2. Ruang Lingkup

### 2.1 Termasuk dalam ruang lingkup produk

| Area | Ringkasan |
| --- | --- |
| Katalog bahasa | Daftar bahasa target berasal dari database, bukan hardcoded. Penambahan bahasa = operasi data, bukan perubahan kode. |
| Kursus & level | Kursus per bahasa dengan level A1–C2 (pemetaan framework lokal untuk JP/KR/ZH), unit, lesson. |
| Empat keterampilan | Listening, Speaking, Reading, Writing sebagai sumbu kemampuan yang dilacak terpisah. |
| Pendukung | Vocabulary, grammar, pronunciation, comprehension sebagai komponen lesson dan pelacakan. |
| Latihan | Mesin latihan (exercise) dengan tipe terdefinisi, penilaian server-side, dan versioning skema. |
| Pengulangan berjarak | Spaced repetition baseline SM-2 untuk kartu kosakata/struktur. |
| Progres | Progres per lesson/unit/kursus, resume, statistik per keterampilan. |
| Gamifikasi | XP, streak, daily goal, achievement, leaderboard (opsional, feature flag). |
| CMS admin | Alur Draft → In Review → Approved → Published → Archived dengan versioning konten. |
| Media | Audio, gambar, dan aset latihan via object storage S3-compatible. |
| Notifikasi | Email transaksional; push notification untuk mobile (fase mobile). |
| Mobile | Android (prioritas). iOS didefer (lihat ADR-0006). |
| Akun & akses | 7 peran dengan RBAC yang ditegakkan di backend. |

### 2.2 Tidak termasuk (lihat §10 untuk daftar lengkap)

Pembayaran otomatis, kelas live/tutor, sertifikasi resmi, media sosial, AI conversation partner,
dan iOS build pada fase awal — **tidak** dibangun di MVP.

### 2.3 Definisi MVP

MVP adalah rilis pertama yang dapat dipakai pengguna nyata untuk menyelesaikan satu jalur
belajar secara utuh dan dapat dikelola oleh tim konten tanpa menyentuh database langsung.

**MVP mencakup Phase 2 sampai Phase 7** (lihat [`roadmap.md`](./roadmap.md)):

- Registrasi, verifikasi email, login, sesi, dan RBAC berjalan.
- Pengguna dapat memilih bahasa dari katalog, mendaftar kursus, mengerjakan lesson, dan melihat
  progresnya setelah reload.
- XP, streak, daily goal, achievement dasar berjalan.
- Review SRS (SM-2) berjalan.
- Editor dan Reviewer dapat membuat serta mempublikasikan konten lewat admin panel.

**Di luar MVP:** aplikasi mobile Android (Phase 8), monetisasi/premium berbayar, pronunciation
scoring otomatis, leaderboard aktif, dan iOS (Phase 9+ / deferred).

> **Status keputusan:** batas MVP ini adalah usulan Product dan **wajib dikonfirmasi Lead**
> sebelum Phase 2 dimulai. Alasannya: memindahkan mobile ke dalam MVP menggeser Phase 8 menjadi
> blocker rilis dan menambah kebutuhan runner Android + emulator yang belum tersedia (F-08 pada
> audit).

---

## 3. Problem Statement

### 3.1 Masalah pengguna

Pembelajar bahasa asing di Indonesia menghadapi tiga hambatan yang saling menguatkan:

1. **Materi tersebar dan tidak berjenjang.** Kosakata di satu aplikasi, tata bahasa di blog,
   latihan mendengar di video. Tidak ada satu tempat yang menyatakan "kamu sekarang di level ini,
   ini langkah berikutnya".
2. **Latihan tanpa umpan balik yang jelas.** Latihan mandiri sering tidak diperiksa, atau
   diperiksa dengan cara yang tidak menjelaskan *mengapa* jawabannya salah.
3. **Motivasi putus di tengah jalan.** Tanpa target harian yang jelas dan tanpa jejak progres,
   pengguna berhenti setelah beberapa hari. Aplikasi yang ada sering memberi rasa "sudah belajar"
   tanpa bukti kemampuan.

Hambatan tambahan yang spesifik untuk konteks Indonesia:

- Materi berbahasa Inggris sebagai bahasa pengantar, padahal penjelasan tata bahasa jauh lebih
  mudah dicerna dalam bahasa ibu.
- Harga langganan aplikasi global relatif mahal terhadap daya beli pelajar dan mahasiswa.
- Koneksi internet tidak selalu stabil, sehingga aplikasi yang sepenuhnya online rapuh dipakai.

### 3.2 Masalah bisnis/operasional

- Tim konten tidak punya alur kerja yang menjaga kualitas: siapa menulis, siapa meninjau, kapan
  layak terbit, dan bagaimana menarik konten yang salah.
- Perubahan konten yang langsung tampil ke pengguna tanpa peninjauan adalah risiko reputasi dan
  risiko koreksi yang mahal.

### 3.3 Peluang

Satu platform dengan **kurikulum berjenjang + penilaian server-side + alur editorial yang
terkontrol** menjawab ketiganya sekaligus, dan menjadi aset yang bisa dikembangkan per bahasa
tanpa menulis ulang aplikasi.

> Dokumen ini **tidak** memuat angka ukuran pasar, pangsa pasar, atau proyeksi pendapatan.
> Angka semacam itu belum punya sumber primer dan tidak boleh dipakai sebagai dasar keputusan.

---

## 4. Ringkasan Solusi

Lingua adalah platform pembelajaran bahasa asing berbasis web (dan kemudian Android) dengan
karakteristik produk berikut:

| Karakteristik | Penjelasan produk |
| --- | --- |
| **Kurikulum berjenjang** | Bahasa → Kursus (level) → Unit → Lesson → Exercise. Pengguna selalu tahu posisinya. |
| **Empat keterampilan terlacak** | Setiap lesson menandai keterampilan yang dilatih; progres dilaporkan per keterampilan, bukan hanya satu angka. |
| **Penilaian di server** | Jawaban dinilai backend; klien tidak pernah menjadi sumber kebenaran skor. |
| **Umpan balik penjelasan** | Setiap exercise punya penjelasan jawaban (`explanation`) yang dapat ditampilkan setelah menjawab. |
| **Review terencana** | Kosakata/struktur yang dipelajari masuk antrean SM-2, bukan diulang acak. |
| **Motivasi terukur** | XP sebagai satuan usaha, streak sebagai konsistensi, daily goal sebagai target harian yang dapat diubah. |
| **Editorial terkontrol** | Konten melewati Draft → In Review → Approved → Published, dengan larangan self-approval. |
| **Bahasa Indonesia sebagai UI utama** | Penjelasan tata bahasa dan antarmuka dalam bahasa Indonesia; bahasa target adalah objek belajar, bukan bahasa aplikasi. |
| **Server-authoritative** | Mobile mengirim *event* idempoten, bukan state akhir yang bisa dimanipulasi. |

Diagram konteks produk:

```mermaid
flowchart LR
    subgraph Pengguna
        G["Guest"]
        FL["Free Learner"]
        PL["Premium Learner"]
    end

    subgraph TimInternal["Tim Internal"]
        CE["Content Editor"]
        CR["Content Reviewer"]
        AD["Administrator"]
        SA["Super Administrator"]
    end

    subgraph Lingua["Platform Lingua"]
        WEB["Web Learner"]
        ADM["Admin Panel"]
        MOB["Mobile Android"]
        API["REST API /api/v1"]
        LE["Learning Engine"]
        SRS["Spaced Repetition SM-2"]
        GAM["Gamifikasi"]
        CMS["CMS + Workflow Editorial"]
        DB[("PostgreSQL 17")]
        OBJ[("Object Storage S3")]
        CACHE[("Redis / Valkey")]
    end

    G --> WEB
    FL --> WEB
    FL --> MOB
    PL --> WEB
    PL --> MOB
    CE --> ADM
    CR --> ADM
    AD --> ADM
    SA --> ADM

    WEB --> API
    MOB --> API
    ADM --> API
    API --> LE
    API --> SRS
    API --> GAM
    API --> CMS
    LE --> DB
    SRS --> DB
    GAM --> DB
    CMS --> DB
    CMS --> OBJ
    API --> CACHE
    LE --> OBJ
```

---

## 5. Target Pengguna & Peran

### 5.1 Peran pengguna

Peran adalah **atribut akun** dan menjadi dasar otorisasi backend. Peran tidak boleh disimpulkan
dari ada/tidaknya tombol di UI (`AGENTS.md` §2).

| Peran | Deskripsi | Kemampuan inti | Batasan |
| --- | --- | --- | --- |
| **Guest** | Belum punya akun, atau sudah punya tetapi belum login. | Melihat landing page, katalog bahasa & kursus yang sudah *Published*, mencoba **lesson demo** yang ditandai eksplisit. | Tidak punya progres tersimpan, tidak bisa enroll, tidak bisa review, tidak bisa akses endpoint yang butuh identitas. |
| **Free Learner** | Akun terverifikasi tanpa langganan aktif. | Seluruh alur belajar, progres, XP, streak, review SRS, achievement. | Akses ke kursus/lmateri yang ditandai `premium` ditolak (403), kuota review harian dibatasi konfigurasi. |
| **Premium Learner** | Akun dengan langganan/entitlement aktif. | Semua kemampuan Free Learner + seluruh konten premium + kuota review penuh. | Tidak punya akses tulis ke konten. |
| **Content Editor** | Penulis materi. | Membuat & menyunting konten berstatus `draft`, mengajukan `in_review`, melihat alasan penolakan, mengunggah media ke draf. | **Tidak** dapat approve, **tidak** dapat publish, **tidak** dapat mengarsipkan konten yang sedang published, tidak dapat mengubah konten milik orang lain yang sudah `in_review` tanpa mengembalikannya ke draft. |
| **Content Reviewer** | Peninjau kualitas materi & bahasa. | Meninjau `in_review`, menyetujui (`approved`) atau menolak dengan catatan wajib. | **Tidak** dapat membuat konten baru dari nol, **tidak** dapat publish, tidak dapat meng-approve konten yang ia sendiri submit (four-eyes). |
| **Administrator** | Operator platform. | Mempublikasikan konten `approved`, mengarsipkan, mengelola katalog bahasa/kursus, mengelola user non-super, melihat audit log, mengelola feature flag. | Tidak dapat mengubah peran Super Administrator, tidak dapat menghapus audit log, tidak dapat melakukan aksi destruktif massal tanpa konfirmasi eksplisit. |
| **Super Administrator** | Pemilik platform. | Semua kemampuan Administrator + mengelola peran (termasuk menunjuk Administrator), konfigurasi sistem, dan override darurat. | Setiap aksi tercatat di audit log; tidak ada aksi yang "tidak terlihat". |

Catatan penting:

- Peran **tidak hierarkis penuh**. Content Reviewer bukan "di atas" Content Editor dalam arti
  bisa melakukan semua yang Editor lakukan; keduanya punya himpunan izin berbeda yang dijumlahkan
  (union) ke peran yang dimiliki akun.
- Satu akun boleh memegang lebih dari satu peran (mis. Editor yang juga Reviewer). Kombinasi ini
  **tetap** dilarang melakukan self-approval pada konten yang ia submit.

### 5.2 Matriks izin ringkas

Legenda: ✅ diizinkan · ❌ ditolak · ◐ diizinkan dengan batasan yang tertulis di catatan.

| Aksi | Guest | Free | Premium | Editor | Reviewer | Admin | Super Admin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lihat konten `published` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Lihat konten `draft` / `in_review` | ❌ | ❌ | ❌ | ◐ milik sendiri + milik tim | ✅ | ✅ | ✅ |
| Registrasi & login | ✅ | — | — | — | — | — | — |
| Enroll kursus | ❌ | ✅ | ✅ | ◐ untuk pengujian di lingkungan non-produksi | ◐ idem | ◐ idem | ◐ idem |
| Submit lesson & dapat XP | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Review SRS | ❌ | ◐ kuota harian | ✅ | ✅ | ✅ | ✅ | ✅ |
| Buat/sunting konten `draft` | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| Submit `in_review` | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| Approve / reject | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Publish / archive | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Kelola katalog bahasa & kursus | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Kelola user & peran | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ user non-super | ✅ |
| Lihat audit log | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Ubah konfigurasi sistem / feature flag | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ flag non-destruktif | ✅ |

---

## 6. Model Produk

### 6.1 Hirarki konten

```mermaid
flowchart TD
    LANG["Language<br/>en, ja, ko, zh, de, fr, es"]
    COURSE["Course<br/>satu bahasa + satu level"]
    UNIT["Unit<br/>tema / kompetensi"]
    LESSON["Lesson<br/>sesi belajar 5-15 menit"]
    EX["Exercise<br/>satu butir latihan"]
    VOCAB["Vocabulary item"]
    GRAM["Grammar point"]
    MEDIA["Media asset"]

    LANG --> COURSE
    COURSE --> UNIT
    UNIT --> LESSON
    LESSON --> EX
    EX --> VOCAB
    EX --> GRAM
    EX --> MEDIA
    LESSON --> MEDIA
    VOCAB -.->|"menghasilkan kartu"| SRS["Review card SM-2"]
    GRAM -.->|"dapat menghasilkan kartu"| SRS
```

### 6.2 Glosarium domain

| Istilah | Definisi produk (bukan definisi teknis) |
| --- | --- |
| **Language** | Bahasa target yang dipelajari (mis. `ja`). Disimpan di database, punya nama asli, nama Indonesia, arah tulisan, dan sistem aksara. |
| **Course** | Satu jalur belajar untuk satu bahasa pada satu level (mis. "Bahasa Jepang A1"). Unit enrollability berada di level ini. |
| **Level** | Posisi kesulitan 1–6. Dipetakan ke CEFR (A1–C2) untuk bahasa Eropa dan ke framework lokal (JLPT/HSK/TOPIK) untuk ditampilkan ke pengguna. |
| **Unit** | Kelompok lesson bertema di dalam course. Punya prasyarat opsional (unit sebelumnya selesai). |
| **Lesson** | Sesi belajar terukur, target 5–15 menit, terdiri dari 6–12 exercise. Unit terkecil yang menyimpan status selesai. |
| **Exercise** | Satu butir latihan dengan tipe, prompt, jawaban benar, dan penjelasan. Unit terkecil yang dinilai. |
| **Attempt** | Satu percobaan menjawab satu exercise dalam satu sesi lesson. |
| **Enrollment** | Hubungan pengguna dengan course yang diikuti, menyimpan status dan progres agregat. |
| **Review card** | Kartu (kosakata/struktur) dengan jadwal ulang menurut SM-2. |
| **Daily goal** | Target XP harian pengguna; dasar perhitungan streak. |
| **Revision** | Versi konten. Publikasi menghasilkan revisi baru yang immutable. |
| **Entitlement** | Hak akses ke konten premium; sumber kebenaran untuk gating, bukan status di klien. |

### 6.3 Aturan konten multibahasa

1. **Daftar bahasa berasal dari database.** Menambah bahasa ke-8 adalah insert data + konten, bukan
   perubahan kode. Tidak ada `match language { "en" => ... }` yang menjadi sumber kebenaran daftar.
2. **UI language ≠ content language.** UI default Bahasa Indonesia; bahasa target adalah isi
   pelajaran. Kode bahasa target disimpan di entitas `Language`, bukan di locale UI.
3. **Tidak memakai bendera negara sebagai ikon bahasa.** Bahasa tidak identik dengan negara
   (mis. Inggris dipakai di banyak negara; Mandarin dipakai di beberapa wilayah). Ikon bahasa
   memakai monogram/kode dua huruf dengan warna dari design token.
4. **Arah tulisan disimpan per bahasa** (`ltr`/`rtl`) agar penambahan bahasa RTL (mis. Arab) tidak
   memerlukan perubahan layout darurat.
5. **Pemetaan level eksplisit.** Setiap course menyimpan `level_index` (1–6) dan opsional
   `external_framework` + `external_level` untuk ditampilkan (JLPT N5, HSK 1, TOPI 1). Pemetaan
   ditulis di data, bukan diturunkan dari nama course.

### 6.4 Tipe exercise

Tipe di bawah adalah daftar tertutup untuk MVP. Penambahan tipe baru = pekerjaan produk, bukan
cukup konfigurasi.

| Tipe | Keterampilan utama | Deskripsi | Penilaian |
| --- | --- | --- | --- |
| `multiple_choice` | Reading / Listening | Pilih satu opsi benar dari 2–6 opsi. | Eksak (`option_id`). |
| `fill_blank` | Reading / Writing | Isi bagian rumpang dengan teks pendek. | Eksak setelah normalisasi (trim, case folding, normalisasi unicode); daftar jawaban alternatif diterima. |
| `matching` | Reading / Vocabulary | Pasangkan N pasangan (istilah ↔ makna). | Eksak per pasangan; skor proporsional. |
| `ordering` | Writing / Grammar | Susun token menjadi urutan benar. | Eksak terhadap satu atau beberapa urutan yang diterima. |
| `listening_choice` | Listening | Putar audio, pilih transkrip/terjemahan yang benar. | Eksak. |
| `dictation` | Listening / Writing | Putar audio, tulis yang didengar. | Eksak setelah normalisasi + ambang toleransi salah ketik minor (dikonfigurasi per exercise). |
| `reading_comprehension` | Reading | Satu passage + 1–4 pertanyaan pilihan ganda. | Eksak per pertanyaan. |
| `production_task` | Speaking / Writing | Tugas produksi: rekam suara atau tulis paragraf pendek dengan panduan. | **MVP:** rule-based (jumlah kata/panjang audio, cakupan kata kunci) + self-assessment terpandu. **Bukan** penilaian otomatis kualitas bahasa. |

> **Keputusan jujur soal Speaking.** Penilaian pelafalan otomatis (pronunciation scoring) **tidak**
> termasuk MVP. Alasannya: membutuhkan layanan/model penilai ucapan pihak ketiga yang belum
> dipilih, belum diuji akurasinya, dan berpotensi memberi skor menyesatkan. Yang dibangun di MVP:
> perekaman, pemutaran ulang, perbandingan dengan audio model, dan checklist pelafalan mandiri.
> Skor otomatis direncanakan pada Phase 9+ setelah ada evaluasi akurasi.

---

## 7. Functional Requirements

Format: setiap requirement punya ID stabil, prioritas MoSCoW, dan **kriteria verifikasi** yang
menyebut cara mengujinya. Prioritas `Must` = syarat MVP; `Should` = target MVP tetapi boleh
tertunda jika memblokir; `Could` = pasca-MVP; `Won't` = eksplisit tidak dibangun (lihat §10).

### 7.1 FR-AUTH — Akun, Sesi, dan Identitas

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-AUTH-01 | Registrasi dengan email + password. Password minimal 10 karakter, wajib dicek terhadap daftar password umum. Hash Argon2id, parameter dari environment. | Must | Test integrasi: registrasi valid → `201`; password hash di DB bukan plaintext dan prefix Argon2id; password 9 karakter → `422`. |
| FR-AUTH-02 | Verifikasi email lewat token sekali pakai berbatas waktu (default 24 jam). Akun `pending_verification` belum bisa enroll. | Must | Test integrasi: token valid → status `active`; token kedaluwarsa → `410`; enroll sebelum verifikasi → `403`. |
| FR-AUTH-03 | Login web memakai cookie sesi `HttpOnly`, `Secure` (di produksi), `SameSite=Lax`, plus proteksi CSRF double-submit. | Must | Test integrasi: respons login mengeset cookie tanpa `HttpOnly=false`; request state-changing tanpa token CSRF → `403`. |
| FR-AUTH-04 | Login mobile memakai access token (pendek, default 15 menit) + refresh token dengan rotasi dan deteksi pemakaian ulang. | Must | Test integrasi: refresh memutar token; refresh lama dipakai ulang → seluruh sesi keluarga token dicabut dan `401`. |
| FR-AUTH-05 | Rate limit dan penguncian sementara pada percobaan login gagal. | Must | Test: 5 kegagalan dalam 15 menit → `429` dengan `Retry-After`; keberhasilan setelah jendela pulih. |
| FR-AUTH-06 | Reset password lewat email; token sekali pakai; reset mencabut semua sesi aktif. | Must | Test integrasi: setelah reset, cookie/session lama → `401`. |
| FR-AUTH-07 | Logout mencabut sesi/token sisi server, bukan hanya menghapus cookie di klien. | Must | Test: cookie lama dipakai setelah logout → `401`. |
| FR-AUTH-08 | Pengguna dapat melihat dan mengubah profil (nama tampilan, avatar, zona waktu, locale UI, daily goal). | Must | Test: ubah zona waktu → perhitungan streak/harian memakai zona baru pada hari berikutnya. |
| FR-AUTH-09 | Ganti password dari dalam aplikasi mewajibkan password lama; mencabut sesi lain. | Should | Test: sesi perangkat lain → `401` setelah ganti password. |
| FR-AUTH-10 | Login pihak ketiga (OAuth) | Won't (MVP) | — |

### 7.2 FR-LANG — Katalog Bahasa

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-LANG-01 | Katalog bahasa dibaca dari database dan diekspos lewat API publik (hanya bahasa dengan minimal satu course `published`). | Must | Test: menghapus semua course sebuah bahasa → bahasa hilang dari `GET /languages` tanpa deploy ulang. |
| FR-LANG-02 | Setiap bahasa menyimpan kode BCP-47, nama asli, nama Indonesia, arah tulisan, dan daftar aksara. | Must | Test skema: kolom `code` unik; insert kode duplikat → constraint error. |
| FR-LANG-03 | Admin (peran Administrator) dapat menambah/menonaktifkan bahasa tanpa perubahan kode. | Must | Test: tambah bahasa ke-8 lewat API admin → muncul di katalog publik setelah punya course published; tidak ada migrasi baru. |
| FR-LANG-04 | Menonaktifkan bahasa tidak menghapus progres pengguna; course menjadi read-only dan tidak bisa dienroll baru. | Should | Test: nonaktifkan bahasa → enroll baru `409`; progres lama masih terbaca. |

### 7.3 FR-COURSE — Kursus dan Level

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-COURSE-01 | Kursus dikelompokkan per bahasa dan level; satu course = satu bahasa + satu level. | Must | Test skema: unique(`language_id`, `level_index`, `slug`). |
| FR-COURSE-02 | Halaman detail course menampilkan silabus (daftar unit + lesson), estimasi durasi, dan prasyarat. | Must | Test UI: course dengan 3 unit menampilkan 3 unit berurutan; unit tanpa lesson menampilkan empty state, bukan daftar kosong tanpa penjelasan. |
| FR-COURSE-03 | Pengguna dapat enroll; satu enrollment per (user, course); re-enroll setelah keluar mempertahankan progres. | Must | Test: enroll dua kali → `409`; setelah `leave` lalu enroll ulang → progres lama utuh. |
| FR-COURSE-04 | Course dapat ditandai prasyarat (course lain harus selesai ≥ X%) dan ditandai premium. | Should | Test: course premium tanpa entitlement → `403` dengan `type` Problem Details yang terdokumentasi. |
| FR-COURSE-05 | Placement test untuk menyarankan level awal. | Could (pasca-MVP) | — |
| FR-COURSE-06 | Katalog dapat difilter per keterampilan dominan, level, dan ketersediaan gratis/premium. | Should | Test: filter level A1 mengembalikan hanya course `level_index = 1`; paginasi mengembalikan metadata `total`. |

### 7.4 FR-LESSON — Sesi Belajar

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-LESSON-01 | Pengguna dapat membuka lesson yang sudah di-unlock; lesson terkunci menampilkan alasan dan prasyarat. | Must | Test: lesson unit 3 dengan unit 2 belum selesai → `403`/status `locked` dengan alasan yang bisa ditampilkan. |
| FR-LESSON-02 | Sesi lesson menyajikan exercise satu per satu dengan indikator posisi (mis. 3 dari 10). | Must | Test UI: menjawab 3 exercise menampilkan "3/10"; reload di tengah sesi memulihkan posisi (lihat FR-LESSON-06). |
| FR-LESSON-03 | Setiap jawaban dinilai server-side; klien tidak menerima kunci jawaban sebelum submit. | Must | Test: respons `start lesson` tidak memuat field `is_correct`/`correct_answer`; penilaian hanya dari endpoint submit. |
| FR-LESSON-04 | Setelah menjawab, pengguna melihat benar/salah + penjelasan (`explanation`) bila tersedia. | Must | Test: exercise dengan explanation menampilkan teks setelah submit; exercise tanpa explanation tidak menampilkan blok kosong. |
| FR-LESSON-05 | Menyelesaikan lesson menghasilkan attempt tercatat, XP, dan perubahan progres dalam satu transaksi. | Must | Test integrasi: satu POST submit menghasilkan tepat 1 baris `lesson_attempt`, 1 entri XP, dan progres `completed` — atau tidak sama sekali bila gagal (rollback). |
| FR-LESSON-06 | Sesi dapat dilanjutkan: server menyimpan posisi terakhir per (user, lesson) selama sesi masih `in_progress`. | Should | Test: putus di exercise 4, buka lagi → mulai dari 4, bukan 1; setelah `completed`, membuka lagi dimulai sebagai sesi latihan ulang. |
| FR-LESSON-07 | Pengguna dapat keluar dari sesi tanpa kehilangan attempt yang sudah dinilai; XP diberikan untuk attempt yang sah, bukan untuk lesson yang harus selesai. | Should | Test: selesaikan 6 dari 10 lalu keluar → attempt 6 tersimpan; XP bertambah sesuai aturan §8.1. |
| FR-LESSON-08 | Lesson dapat ditandai sebagai **demo** dan disajikan ke Guest tanpa menyimpan progres. | Should | Test: Guest menyelesaikan lesson demo → tidak ada baris progres; ajakan registrasi muncul di akhir. |
| FR-LESSON-09 | Susunan exercise dalam satu sesi dapat diacak dengan seed per attempt agar urutan stabil saat resume. | Could | — |

### 7.5 FR-EXER — Mesin Latihan

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-EXER-01 | Setiap tipe exercise di §6.4 punya skema JSONB berversie dan divalidasi saat pembuatan konten maupun saat penilaian. | Must | Test unit: payload dengan `schema_version` tidak dikenal → `422`; payload valid versi 1 diterima. |
| FR-EXER-02 | Penilaian deterministik dan dapat diulang: input sama → hasil sama. | Must | Test unit: 1.000 kali evaluasi input sama menghasilkan skor identik. |
| FR-EXER-03 | `fill_blank` dan `dictation` memakai normalisasi eksplisit (trim, unicode NFC, case folding untuk bahasa tanpa case-sensitivity) yang terdokumentasi. | Must | Test unit: "  Straße " dan "strasse" sesuai aturan normalisasi yang didefinisikan; perilaku tertulis di docs/07-learning-engine. |
| FR-EXER-04 | Exercise dapat menyimpan `explanation` dan `hint` opsional, keduanya bisa berisi teks berformat terbatas (bold/italic/mono) yang disanitasi. | Must | Test: input `explanation` berisi HTML mentah → disanitasi; tidak ada XSS pada render. |
| FR-EXER-05 | Skor exercise proporsional untuk `matching` (mis. 3 dari 4 pasangan = 0,75). | Should | Test unit: matriks skor per tipe terdokumentasi dan cocok dengan implementasi. |
| FR-EXER-06 | Exercise `production_task` menyimpan artefak (teks atau audio) untuk ditinjau pengguna sendiri; tidak memberi klaim kualitas bahasa. | Should | Test: submit teks 40 kata → tersimpan + feedback rule-based yang menyebut jumlah kata; tidak ada label "benar/salah" palsu. |

### 7.6 FR-VOCAB — Kosakata & Grammar

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-VOCAB-01 | Setiap bahasa punya daftar kosakata dengan lemma, terjemahan Indonesia, kelas kata, romanisasi (untuk aksara non-Latin), audio opsional, dan contoh kalimat. | Must | Test skema: `romanization` NOT NULL untuk bahasa dengan `script != latin` (constraint), NULL untuk bahasa Latin. |
| FR-VOCAB-02 | Kosakata yang muncul di lesson yang diselesaikan otomatis dibuatkan review card (lihat FR-SRS-01). | Must | Test integrasi: selesaikan lesson berisi 5 kata baru → 5 kartu baru dengan `due_at` sesuai SM-2. |
| FR-VOCAB-03 | Pengguna dapat menandai kosakata sebagai favorit dan melihat daftar favorit. | Should | Test: tandai → muncul di `GET /vocabulary/favorites`; batalkan → hilang. |
| FR-VOCAB-04 | Grammar point punya penjelasan berbahasa Indonesia, contoh, dan daftar kesalahan umum. | Must | Test konten: grammar point tanpa penjelasan Indonesia ditolak oleh validasi publish (lihat FR-CMS-07). |
| FR-VOCAB-05 | Kosakata dan grammar dapat dicari dalam satu bahasa target. | Could | — |

### 7.7 FR-SRS — Pengulangan Berjarak (SM-2)

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-SRS-01 | Kartu review memakai algoritma **SM-2** sebagai baseline, dengan parameter awal default dari konfigurasi (bukan hardcode). | Must | Test unit: tabel urutan kualitas jawaban → interval yang diharapkan, memakai vektor uji yang ditetapkan di `docs/07-learning-engine/spaced-repetition.md`. |
| FR-SRS-02 | Antrean "due" dihitung dari `due_at <= now()` pada zona waktu pengguna dan dibatasi kuota harian. | Must | Test: kartu jatuh tempo besok tidak muncul hari ini; kuota 20 → maksimal 20 kartu per pengguna per hari. |
| FR-SRS-03 | Sesi review menyajikan sisi depan, pengguna menilai dirinya (4 tingkat: lupa / bingung / ingat / lancar) yang dipetakan ke kualitas SM-2. | Must | Test UI: 4 tombol penilaian tersedia dan dapat dioperasikan keyboard; penilaian tercatat pada kartu. |
| FR-SRS-04 | Kartu yang dijawab "lupa" kembali muncul di sesi yang sama (maksimal N kali, dikonfigurasi) untuk melindungi retensi. | Should | Test: jawab lupa → kartu kembali muncul sebelum sesi selesai, dengan batas pengulangan per sesi. |
| FR-SRS-05 | Pengguna dapat menangguhkan (suspend) kartu dan menghapus kartu dari antrean. | Should | Test: kartu disuspend tidak muncul di due; tidak dihitung pada statistik retensi. |
| FR-SRS-06 | Statistik review: jumlah review 7/30 hari, tingkat retensi, dan perkiraan beban review besok. | Should | Test: seed data 30 hari → angka statistik cocok dengan perhitungan query independen. |
| FR-SRS-07 | Migrasi ke FSRS (jika dipilih nanti) memerlukan ADR baru dan tidak boleh diklaim sebelum tervalidasi. | Won't (MVP) | — |

### 7.8 FR-PROG — Progres & Statistik

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-PROG-01 | Status lesson: `not_started` → `in_progress` → `completed`; status diturunkan dari attempt, bukan diset klien. | Must | Test: POST status dari klien diabaikan/ditolak; status hanya berubah lewat jalur submit. |
| FR-PROG-02 | Progres unit = persentase lesson `completed`; progres course = agregasi unit dengan bobot jumlah lesson. | Must | Test unit: 4 dari 8 lesson unit selesai → 50%; course 2 unit (4 + 6 lesson), 2 + 3 selesai → 50%. |
| FR-PROG-03 | Progres dan XP yang sudah dicatat muncul kembali setelah reload dan setelah login di perangkat lain. | Must | Test E2E: selesaikan lesson di browser A, login di browser B → progres dan XP identik. |
| FR-PROG-04 | Statistik per keterampilan (Listening/Speaking/Reading/Writing) dihitung dari attempt bertag keterampilan. | Must | Test: lesson bertag Reading+Listening menambah kedua metrik; Speaking tetap 0 bila tidak ada attempt Speaking. |
| FR-PROG-05 | Riwayat aktivitas harian (XP per hari, lesson selesai per hari) tersedia minimal 90 hari terakhir. | Should | Test: seed 120 hari → endpoint mengembalikan 90 hari terakhir, terurut, tanpa gap palsu. |
| FR-PROG-06 | Reset progres (per course) tersedia dengan konfirmasi eksplisit dan tercatat di audit log. | Could | — |

### 7.9 FR-GAME — Gamifikasi

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-GAME-01 | XP diberikan untuk jawaban benar dan bonus penyelesaian lesson. Rumus pasti ditetapkan di §8.1 dan diuji unit. | Must | Test unit: 10 soal, 7 benar, tanpa bonus streak → XP sesuai rumus (lihat contoh §8.1). |
| FR-GAME-02 | XP dicatat sebagai **ledger append-only**; total XP adalah jumlah ledger, bukan kolom yang bisa ditimpa. | Must | Test: tidak ada endpoint yang menulis `total_xp` secara langsung; penulisan hanya lewat insert ledger. |
| FR-GAME-03 | Streak bertambah 1 bila XP harian ≥ daily goal; hari tanpa pencapaian tidak menambah, dan streak baru direset setelah 2 hari berturut-turut gagal. | Must | Test unit: skenario 5 hari (memenuhi, memenuhi, gagal, gagal, memenuhi) menghasilkan streak yang ditetapkan di test vector. |
| FR-GAME-04 | Perhitungan harian memakai zona waktu pengguna (default `Asia/Jakarta`), disimpan UTC. | Must | Test: pengguna zona `Asia/Jayapura` menyelesaikan lesson pukul 23:30 lokal → dihitung pada hari lokal tersebut. |
| FR-GAME-05 | Daily goal dapat diubah pengguna (pilihan 10/20/30/50 XP); perubahan berlaku hari berikutnya, bukan hari berjalan. | Should | Test: ubah goal pukul 23:00 → hari itu tetap memakai goal lama. |
| FR-GAME-06 | Achievement berbasis aturan data (mis. "lesson pertama selesai", "streak 7 hari", "100 kata dikuasai") dan diberikan sekali per aturan. | Should | Test: memicu syarat dua kali → hanya satu baris achievement, tanpa error. |
| FR-GAME-07 | Level pengguna diturunkan dari total XP dengan fungsi yang didokumentasikan dan monoton naik. | Should | Test unit: XP 0 → level 1; batas setiap level diuji; XP tidak pernah menurunkan level. |
| FR-GAME-08 | Leaderboard mingguan bersifat **opt-in** dan berada di belakang feature flag, default **off**. | Could (pasca-MVP) | Test: dengan flag off, endpoint mengembalikan `404`/`403` sesuai kontrak, dan UI tidak menampilkan tautan. |
| FR-GAME-09 | Pengguna dapat menyembunyikan nama tampilan dari leaderboard (tampil sebagai "Pelajar Anonim"). | Could | — |

### 7.10 FR-CMS — Admin CMS & Workflow Editorial

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-CMS-01 | Konten memiliki status `draft`, `in_review`, `approved`, `published`, `archived` dengan transisi tertutup (lihat §8.3). | Must | Test: transisi tidak sah (mis. `draft` → `published`) → `409` dengan alasan. |
| FR-CMS-02 | Konten `draft` dapat disunting Editor tanpa memengaruhi versi `published` yang sedang dipakai pengguna. | Must | Test: sunting draft → endpoint publik masih mengembalikan versi published sebelumnya (byte-identik). |
| FR-CMS-03 | Setiap publikasi menghasilkan `revision` baru yang immutable; riwayat revisi dapat dilihat. | Must | Test: publish 3 kali → 3 revisi, dua pertama tidak dapat diubah, konten publik = revisi terakhir published. |
| FR-CMS-04 | Reviewer dapat menolak dengan catatan wajib (minimal 10 karakter); catatan terlihat oleh Editor yang submit. | Must | Test: reject tanpa catatan → `422`; catatan tampil di detail konten untuk penulis. |
| FR-CMS-05 | Self-approval dilarang: akun yang submit `in_review` tidak dapat approve konten yang sama. | Must | Test: akun dual-role submit lalu approve → `403`; akun lain dengan izin Reviewer berhasil. |
| FR-CMS-06 | Hanya konten `approved` dapat dipublikasikan; Administrator mempublikasikan dan hasilnya langsung terlihat pada endpoint publik. | Must | Test: publish dari `draft` → `409`; publish dari `approved` → `200`, publikasi terlihat pada GET publik < 1 detik. |
| FR-CMS-07 | Validasi kelayakan terbit: minimal N exercise, setiap exercise punya kunci jawaban, setiap exercise listening punya media audio, grammar/vocab punya penjelasan Indonesia, tidak ada rujukan media yang hilang. | Must | Test: lesson dengan 0 exercise → publish ditolak dengan daftar pelanggaran per field. |
| FR-CMS-08 | Mengarsipkan konten `published` menariknya dari katalog publik tanpa menghapus progres pengguna yang sudah ada. | Must | Test: arsipkan lesson → hilang dari silabus; progres lama pengguna masih terbaca dan halaman lesson menampilkan status arsip yang jelas. |
| FR-CMS-09 | Editor dapat mengunggah media ke draf; media divalidasi tipe (magic bytes) dan ukuran; audio wajib punya durasi terdeteksi. | Must | Test: unggah `.exe` dengan mime `audio/mpeg` → `422`; audio 25 MB (batas 20 MB) → `413`. |
| FR-CMS-10 | Setiap aksi CMS (create, submit, approve, reject, publish, archive) tercatat di audit log dengan aktor, waktu, entitas, dan perubahan status. | Must | Test: 6 aksi dilakukan → 6 entri audit log dengan `actor_id` benar; audit log tidak dapat dihapus lewat API. |
| FR-CMS-11 | Editorial review mengikuti checklist tata bahasa, akurasi terjemahan, ejaan, dan konsistensi romanisasi. | Should | Test: checklist tersimpan per konten + hasil review; tidak bisa approve bila checklist wajib kosong (bila diaktifkan konfigurasi). |
| FR-CMS-12 | Kolaborasi komentar per baris/field konten. | Could | — |
| FR-CMS-13 | Penjadwalan publikasi (publish terjadwal). | Could | — |
| FR-CMS-14 | Impor/ekspor konten massal (CSV/JSON). | Could | — |

### 7.11 FR-MEDIA — Media & Aset

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-MEDIA-01 | Audio/gambar disimpan di object storage S3-compatible (MinIO di dev) dan disajikan lewat URL bertanda tangan berbatas waktu. | Must | Test: URL langsung tanpa signature → `403`; URL bertanda tangan kedaluwarsa → `403`. |
| FR-MEDIA-02 | Format audio yang didukung untuk MVP: MP3 dan OGG/Opus; gambar: WebP dan JPEG. Daftar tertutup dan terdokumentasi. | Must | Test: unggah FLAC → `422` dengan pesan yang menyebut format didukung. |
| FR-MEDIA-03 | Batas ukuran: audio 20 MB, gambar 5 MB. Divalidasi di backend, bukan hanya di UI. | Must | Test: unggah di atas batas → `413`; tidak ada byte yang tersimpan permanen. |
| FR-MEDIA-04 | Setiap gambar wajib punya `alt_text` sebelum konten boleh dipublikasikan. | Must | Test: publish lesson dengan gambar tanpa alt → ditolak (FR-CMS-07). |
| FR-MEDIA-05 | Setiap audio latihan mendengarkan punya transkrip; transkrip ditampilkan setelah menjawab (bukan sebelum). | Should | Test: transkrip tidak ada di payload sebelum submit; muncul setelah submit. |
| FR-MEDIA-06 | Deduplikasi media berdasarkan hash isi untuk menghemat storage. | Could | — |

### 7.12 FR-NOTIF — Notifikasi

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-NOTIF-01 | Email transaksional: verifikasi akun, reset password, konfirmasi perubahan email. Wajib ada sebelum akun aktif. | Must | Test integrasi dengan SMTP palsu: registrasi menghasilkan 1 email berisi token yang valid. |
| FR-NOTIF-02 | Email pengingat streak dan ringkasan mingguan bersifat opt-in, dengan tautan berhenti berlangganan sekali klik (tanpa login). | Should | Test: klik unsubscribe → tidak ada email berikutnya; preferensi tersimpan pada akun. |
| FR-NOTIF-03 | Push notification untuk mobile (pengingat harian, achievement). | Should (Phase 8) | Test: device token terdaftar menerima 1 notifikasi uji; token tidak valid dihapus otomatis. |
| FR-NOTIF-04 | Pengiriman email dijalankan sebagai job latar dengan percobaan ulang terbatas dan pencatatan kegagalan. | Must | Test: SMTP gagal 3x → job masuk status gagal permanen + baris log; tidak memblokir response HTTP. |
| FR-NOTIF-05 | Notifikasi dalam aplikasi (inbox). | Could | — |

### 7.13 FR-OFFLINE — Mode Offline (Mobile, Phase 8)

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-OFFLINE-01 | Pengguna dapat mengunduh satu course untuk dipakai offline (teks + audio) dan melihat ukuran unduhan sebelum menyetujui. | Should (Phase 8) | Test: unduh course 20 lesson → ukuran dilaporkan sebelum konfirmasi; setelah unduh, mode pesawat tetap bisa membuka lesson. |
| FR-OFFLINE-02 | Hasil belajar offline dikirim sebagai **event** ber-`event_id` (UUID) yang idempoten, bukan state akhir. | Should (Phase 8) | Test: kirim event yang sama 3x → server menyimpan 1 event, XP tidak berlipat. |
| FR-OFFLINE-03 | Sinkronisasi berjalan otomatis saat koneksi pulih dan menampilkan status (pending/tersinkron/gagal). | Should (Phase 8) | Test: 10 event offline → semua tersinkron; UI menampilkan 10/10 tersinkron. |
| FR-OFFLINE-04 | Konflik diselesaikan server-authoritative: server menolak event yang tidak sah dan memberi alasan yang dapat ditampilkan. | Should (Phase 8) | Test: event dengan `lesson_id` tidak dikenal → ditandai gagal permanen, tidak diulang selamanya. |
| FR-OFFLINE-05 | Token mobile disimpan di secure storage platform, bukan storage biasa. | Should (Phase 8) | Test review keamanan: token tidak muncul di log, tidak tersimpan di plaintext preference. |

### 7.14 FR-PREM — Entitlement & Premium

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-PREM-01 | Gating konten premium dicek di backend berdasarkan entitlement aktif, bukan dari flag di klien. | Must (mekanisme) | Test: user free meminta lesson premium → `403` walau UI dimanipulasi; user premium → `200`. |
| FR-PREM-02 | Entitlement dapat diberikan manual oleh Administrator (mis. kompensasi) dengan masa berlaku dan catatan. | Must (mekanisme) | Test: grant 30 hari → akses premium aktif; setelah kedaluwarsa → kembali `403`. |
| FR-PREM-03 | Integrasi payment gateway otomatis (langganan berbayar). | Won't (MVP) | — |
| FR-PREM-04 | Halaman harga & riwayat transaksi. | Won't (MVP) | — |

> **Keputusan produk:** MVP **tidak** memuat pembayaran. Peran `Premium Learner` dan mekanisme
> entitlement tetap dibangun (karena gating harus benar sejak awal dan sulit ditambal belakangan),
> tetapi sumber entitlement di MVP hanya pemberian manual oleh Administrator. Pembayaran otomatis
> masuk Phase 9 setelah model harga diputuskan Lead.

### 7.15 FR-ADMIN — Administrasi Platform

| ID | Requirement | Prioritas | Kriteria verifikasi |
| --- | --- | --- | --- |
| FR-ADMIN-01 | Administrator dapat mencari, memfilter (peran, status, tanggal daftar), dan menonaktifkan akun non-super. | Must | Test: nonaktifkan akun → login berikutnya `401`/`403` dengan pesan yang jelas; data belajar tidak terhapus. |
| FR-ADMIN-02 | Super Administrator dapat menetapkan/mencabut peran; perubahan peran tercatat di audit log. | Must | Test: cabut peran Reviewer → akses approve berikutnya `403`; audit log memuat perubahan lama→baru. |
| FR-ADMIN-03 | Feature flag dapat dinyalakan/dimatikan per lingkungan (mis. leaderboard, push). | Should | Test: matikan flag leaderboard → endpoint & UI konsisten nonaktif. |
| FR-ADMIN-04 | Dashboard operasional: jumlah pengguna aktif, lesson diselesaikan, konten menunggu review, kegagalan job. | Should | Test: seed data → angka dashboard cocok dengan query independen pada rentang tanggal yang sama. |
| FR-ADMIN-05 | Audit log dapat difilter per aktor, entitas, dan rentang waktu; append-only. | Must | Test: tidak ada endpoint DELETE/PATCH audit log (`405`). |
| FR-ADMIN-06 | Ekspor data yang dibutuhkan untuk dukungan (mis. riwayat XP pengguna) dalam CSV, dengan otorisasi dan log akses. | Could | — |

---

## 8. Aturan Bisnis (Invariant)

Aturan di bagian ini **mengikat** dan harus punya unit test di layer domain. Bila kode dan
dokumen berbeda, keduanya wajib diperbaiki di commit yang sama (`AGENTS.md` §11).

### 8.1 XP

- Jawaban benar = **1 XP** per exercise (dikonfigurasi, tidak hardcode).
- Bonus menyelesaikan lesson = **10 XP**.
- Bonus lesson sempurna (semua benar) = **+5 XP**.
- Bonus pertama kali menyelesaikan lesson = **+10 XP**; menyelesaikan ulang tidak memberi bonus ini.
- XP **hanya** diberikan atas attempt yang tersimpan; tidak ada XP untuk login, membuka halaman,
  atau aksi UI murni.
- XP tidak dapat dikurangi. Koreksi kesalahan dilakukan dengan entri ledger baru bertipe
  `adjustment` bernilai negatif, disertai alasan dan aktor.

Contoh terverifikasi: lesson 10 soal, 7 benar, penyelesaian pertama, tidak sempurna →
`7×1 + 10 + 10 = 27 XP`.

### 8.2 Streak & Daily Goal

- Hari dihitung menurut zona waktu pengguna; batas hari adalah tengah malam lokal.
- `daily_goal_xp` default **20**, pilihan sah: 10, 20, 30, 50.
- Streak +1 bila XP hari itu ≥ daily goal.
- Hari gagal **tidak** langsung mereset: reset terjadi bila ada **2 hari berturut-turut** di bawah
  goal. Ini memberi toleransi satu hari terlewat tanpa menghapus motivasi.
- Streak freeze/repair tidak ada di MVP (kandidat pasca-MVP, harus punya ADR bila menambah
  konsumsi XP).

### 8.3 Workflow Editorial

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> InReview: Editor submit
    InReview --> Draft: Reviewer reject (catatan wajib)
    InReview --> Approved: Reviewer approve
    Approved --> Draft: Editor revisi
    Approved --> Published: Administrator publish
    Published --> Archived: Administrator archive
    Archived --> Draft: Editor buat revisi baru
    Published --> Draft: Editor buat revisi baru
```

Aturan transisi:

| Dari | Ke | Siapa | Syarat tambahan |
| --- | --- | --- | --- |
| `draft` | `in_review` | Content Editor (pemilik draf) | Lolos validasi kelayakan (FR-CMS-07) pada level yang diperiksa saat review, bukan saat publish. |
| `in_review` | `draft` | Content Reviewer | Catatan penolakan wajib ≥ 10 karakter. |
| `in_review` | `approved` | Content Reviewer | **Bukan** akun yang submit. |
| `approved` | `published` | Administrator | Menghasilkan revisi baru immutable. |
| `approved` | `draft` | Content Editor | Revisi lanjutan sebelum terbit. |
| `published` | `archived` | Administrator | Tidak menghapus progres pengguna. |
| `published` | `draft` | Content Editor | Membuat draf revisi; versi published tetap hidup sampai revisi dipublikasikan. |

Aturan tambahan:

- Tidak ada transisi langsung `draft` → `published`.
- Setiap konten menyimpan `submitted_by` dan `reviewed_by`; keduanya tidak boleh sama ketika
  transisi `in_review` → `approved`.
- Konten `published` **tidak pernah** disunting di tempat.

### 8.4 Gating & Akses Konten

- Urutan pemeriksaan wajib: (1) konten ada dan `published`, (2) prasyarat keterbukaan lesson,
  (3) entitlement premium, (4) status akun aktif. Urutan ini menentukan status HTTP yang
  dikembalikan dan tidak boleh acak.
- Konten yang tidak `published` **selalu** `404` bagi pengguna non-internal (bukan `403`), agar
  tidak membocorkan keberadaan konten yang belum terbit.

### 8.5 Idempotensi

- Submit lesson, submit review, dan sinkronisasi event mobile wajib idempoten terhadap kunci
  (user, lesson, attempt) atau `event_id`.
- Bila operasi idempoten diterima dua kali dengan payload identik, server mengembalikan hasil yang
  sama tanpa efek samping kedua (tidak ada XP ganda).

### 8.6 Keterampilan

- Setiap lesson menandai minimal satu keterampilan; tag menentukan metrik progres keterampilan.
- Lesson tidak boleh diberi tag Speaking bila tidak ada `production_task` bertipe audio.

---

## 9. Non-Functional Requirements

Semua angka di bawah adalah **target** untuk MVP, bukan hasil pengukuran. Angka dinyatakan sebagai
target agar dapat diuji; bila tidak tercapai, dokumen ini harus diperbarui dengan alasan.

### 9.1 Performa

| ID | Requirement (target) | Cara ukur |
| --- | --- | --- |
| NFR-PERF-01 | p95 latensi API baca (`GET`) < 300 ms, tulis (`POST/PATCH`) < 500 ms, diukur server-side pada dataset seed standar (500 course, 10.000 lesson, 50.000 exercise, 100.000 user) di CI/perf test. | k6 atau locust pada environment staging. |
| NFR-PERF-02 | p95 endpoint submit lesson < 700 ms, termasuk transaksi XP + progres + kartu review. | k6, skenario 50 virtual user bersamaan. |
| NFR-PERF-03 | LCP halaman learner p75 < 2,5 detik pada simulasi 4G lambat dengan ukuran transfer halaman < 300 KB (setelah kompresi) untuk halaman lesson. | Lighthouse CI / WebPageTest sebagai gate. |
| NFR-PERF-04 | Tidak ada N+1 query pada endpoint list; setiap endpoint list punya `EXPLAIN ANALYZE` yang diperiksa di PR yang menambahkannya. | Review + query log. |
| NFR-PERF-05 | Bundel WASM awal web learner ≤ 3 MB (kompresi brotli) untuk first meaningful route; ukuran dilacak di CI dan tidak boleh naik > 10% tanpa persetujuan. | Build artifact size check. |
| NFR-PERF-06 | Audio latihan mendengarkan mulai diputar ≤ 1 detik setelah tombol ditekan pada koneksi 4 Mbps (byte-range / streaming, bukan unduh penuh). | Pengukuran manual terdokumentasi + test media. |

### 9.2 Keamanan

| ID | Requirement | Cara ukur |
| --- | --- | --- |
| NFR-SEC-01 | Password di-hash Argon2id dengan parameter dari environment; tidak ada parameter yang ditulis di kode. | Test + review konfigurasi. |
| NFR-SEC-02 | Semua endpoint yang mengubah data untuk peran internal memeriksa izin di backend; test negatif wajib ada untuk setiap endpoint admin. | Matriks test otorisasi per endpoint. |
| NFR-SEC-03 | Tidak ada secret di repository, log, atau image; hanya dari env/config. | Secret scanning di CI. |
| NFR-SEC-04 | Respons error produksi tidak memuat stack trace, SQL, atau nama tabel internal. | Test snapshot Problem Details. |
| NFR-SEC-05 | Rate limit pada auth (login, register, reset) dan pada endpoint submit untuk mencegah penyalahgunaan XP. | Test beban + test negatif. |
| NFR-SEC-06 | Cookie sesi `HttpOnly` + `Secure` + `SameSite`; endpoint state-changing memerlukan CSRF token. | Test integrasi + header check. |
| NFR-SEC-07 | Audit log untuk semua aksi administratif dan editorial; append-only. | Test akses + review model data. |
| NFR-SEC-08 | Unggahan divalidasi berdasarkan isi (magic bytes) dan ukuran, disimpan dengan nama acak, tidak dieksekusi/di-render sebagai HTML. | Test unggah berbahaya. |
| NFR-SEC-09 | Session/token dicabut saat logout, ganti password, dan reset password. | Test negatif reuse. |

### 9.3 Aksesibilitas

| ID | Requirement | Cara ukur |
| --- | --- | --- |
| NFR-A11Y-01 | Target WCAG 2.2 Level AA untuk web learner dan admin. | Audit axe-core: 0 pelanggaran `critical`/`serious` pada halaman utama; audit manual keyboard. |
| NFR-A11Y-02 | Semua alur inti (registrasi, pilih bahasa, kerjakan lesson, review) dapat diselesaikan hanya dengan keyboard. | Test manual terdaftar + dokumentasi hasilnya. |
| NFR-A11Y-03 | Kontras teks ≥ 4,5:1 (teks kecil) dan ≥ 3:1 (teks besar/ikon fungsional). | Token warna diperiksa otomatis di design system. |
| NFR-A11Y-04 | Target sentuh ≥ 44×44 px pada mobile dan pada tombol penilaian review (yang sering salah tekan). | Review UI + test visual. |
| NFR-A11Y-05 | Setiap media audio punya transkrip; setiap gambar punya `alt`; setiap form punya `label` terhubung. | Test konten + lint aksesibilitas. |
| NFR-A11Y-06 | Menghormati `prefers-reduced-motion`; tidak ada animasi wajib untuk memahami state. | Review manual. |
| NFR-A11Y-07 | Status tidak disampaikan hanya dengan warna (benar/salah juga lewat ikon + teks). | Review komponen exercise. |

### 9.4 Internasionalisasi & Lokalisasi

| ID | Requirement | Cara ukur |
| --- | --- | --- |
| NFR-I18N-01 | Tidak ada string UI yang di-hardcode di komponen; semua lewat crate `localization`. | Lint/test yang memindai literal teks pada RSX. |
| NFR-I18N-02 | Format tanggal, angka, dan waktu memakai locale pengguna; penyimpanan UTC. | Test unit formatter; test kasus batas tengah malam. |
| NFR-I18N-03 | Penambahan locale UI baru tidak memerlukan perubahan kode komponen. | Bukti: menambah berkas string locale (mis. `en`) mengubah UI tanpa edit komponen. |
| NFR-I18N-04 | UI utama Bahasa Indonesia; istilah teknis grammar memakai istilah Indonesia yang konsisten (daftar istilah di `docs/07-learning-engine`). | Review konten & glosarium. |

### 9.5 Reliabilitas & Observabilitas

| ID | Requirement | Cara ukur |
| --- | --- | --- |
| NFR-REL-01 | Operasi multi-tabel (submit lesson, XP, streak, review card) atomik dalam satu transaksi; kegagalan parsial tidak meninggalkan data setengah jadi. | Test integrasi kegagalan di tengah transaksi. |
| NFR-REL-02 | Log terstruktur (`tracing`) dengan `request_id` yang dapat dilacak dari akses HTTP sampai query; tanpa PII/token. | Sample log diperiksa di review. |
| NFR-REL-03 | Endpoint health/readiness tersedia dan dipakai CI/CD untuk gate deploy. | Smoke test. |
| NFR-REL-04 | Job latar (email, pemrosesan media) punya retry terbatas dan terlihat statusnya, tanpa menggantung antrean. | Test job gagal. |
| NFR-REL-05 | Backup database harian + prosedur restore yang diuji minimal sekali sebelum rilis publik. | Dokumen + catatan uji restore. |
| NFR-REL-06 | Target ketersediaan MVP: 99,5% per bulan (di luar jadwal pemeliharaan yang diumumkan). | Monitoring uptime. |

### 9.6 Privasi & Data

| ID | Requirement | Cara ukur |
| --- | --- | --- |
| NFR-PRIV-01 | Kumpulkan data minimum: email, nama tampilan, preferensi belajar. Tidak ada data sensitif yang tidak diperlukan. | Review skema data. |
| NFR-PRIV-02 | Rekaman suara (bila fitur Speaking dipakai) disimpan dengan akses terbatas, retensi terdefinisi, dan dapat dihapus pengguna. | Review kebijakan + test hapus. |
| NFR-PRIV-03 | Pengguna dapat meminta ekspor dan penghapusan akun; penghapusan memusnahkan atau menganonimkan PII. | Test alur + dokumentasi. |
| NFR-PRIV-04 | Log tidak memuat email lengkap, token, atau isi rekaman. | Sample log + review. |

### 9.7 Kompatibilitas & Perangkat

| ID | Requirement |
| --- | --- |
| NFR-COMPAT-01 | Browser target MVP: 2 versi terakhir Chrome, Edge, Firefox, Safari (desktop & iOS Safari). |
| NFR-COMPAT-02 | Web learner responsif dari lebar 360 px; admin dioptimalkan untuk ≥ 1024 px namun tetap dapat dipakai di 768 px. |
| NFR-COMPAT-03 | Android minimum yang didukung ditetapkan saat Phase 8 (target: API 26+) dan diuji di AVD API 34. |
| NFR-COMPAT-04 | iOS tidak dijanjikan pada MVP; bila dibangun, validasi hanya di CI `macos-14` (ADR-0006). |

---

## 10. Out of Scope

Daftar berikut **eksplisit tidak dibangun** pada MVP. Menambahkannya memerlukan keputusan Lead dan
pembaruan dokumen ini.

| Area | Alasan tidak masuk MVP |
| --- | --- |
| Pembayaran/langganan otomatis | Model harga belum diputuskan; integrasi payment menambah permukaan risiko dan kepatuhan. |
| Kelas live, tutor, jadwal 1-on-1 | Bukan bagian dari model produk berbasis konten mandiri; butuh operasi manusia. |
| Sertifikat resmi / pengakuan institusi | Berimplikasi hukum dan akreditasi; di luar kapasitas produk saat ini. |
| Deteksi pelafalan otomatis (speech scoring) | Butuh layanan pihak ketiga + validasi akurasi; risiko memberi skor menyesatkan. |
| AI conversation partner / chatbot tutor | Butuh keputusan biaya, moderasi, dan kualitas jawaban; belum ada desain keamanan. |
| Fitur sosial (feed, follow, komentar publik, chat antarpengguna) | Menambah beban moderasi dan risiko privasi; leaderboard pun ditunda. |
| Gamifikasi lanjutan (koin, toko item, energi/hearts gate, battle) | Bertentangan dengan prinsip "belajar tidak dihukum"; kandidat untuk dievaluasi ulang dengan data. |
| iOS build pada fase awal | Host tidak dapat membangun/memvalidasi (F-07). Deferred ke CI macOS. |
| Multi-tenant / white-label untuk institusi | Model bisnis belum ada; menambah kompleksitas otorisasi besar. |
| Marketplace konten pihak ketiga | Butuh mekanisme revenue share, moderasi, dan kontrak. |
| Podcast/video course penuh | Produksi konten berat; di luar kapasitas MVP. |
| Desktop native app | Web + Android sudah menjangkau target pengguna awal. |
| Offline penuh untuk web | Kompleksitas sinkronisasi tinggi; web tetap butuh koneksi untuk submit. |

---

## 11. Dependency & Asumsi

### 11.1 Dependency teknis

| Dependency | Dibutuhkan oleh | Status |
| --- | --- | --- |
| Rust toolchain GNU + `rust-lld` | Semua build | Tersedia (audit D-01/D-02). |
| Dioxus CLI `=0.7.10` | Web/Admin/Mobile build | **Belum terpasang** (F-03) — blocker Phase 2. |
| Docker daemon atau WSL2 | PostgreSQL 17, Valkey, MinIO | **Belum aktif** (F-04/F-05) — butuh keputusan pengguna. |
| Target Rust Android + NDK | Phase 8 | Belum ditambahkan (F-06). |
| Emulator/perangkat Android | Verifikasi Phase 8 | **Belum ada** (F-08) — butuh keputusan pengguna. |
| Runner macOS CI | Verifikasi iOS (pasca-MVP) | Perlu dibuat di Phase 2. |
| Layanan email SMTP | Verifikasi akun | Perlu penyedia (bisa dev: Mailpit/Mailhog). |

### 11.2 Asumsi produk

| ID | Asumsi | Dampak bila salah |
| --- | --- | --- |
| A-01 | Pengguna menilai nilai produk dari kualitas materi dan kejelasan progres, bukan dari jumlah bahasa. | Prioritas bergeser ke kualitas 1 bahasa daripada kuantitas katalog. |
| A-02 | Sesi 5–15 menit lebih mungkin diselesaikan konsisten daripada sesi 45 menit. | Struktur lesson perlu dirombak; angka ini dipakai untuk membatasi jumlah exercise. |
| A-03 | Penjelasan tata bahasa dalam Bahasa Indonesia secara signifikan menurunkan beban kognitif pemula. | Lokalisasi penjelasan bisa diturunkan prioritasnya. |
| A-04 | Android lebih relevan daripada iOS untuk target pengguna awal. | Urutan platform mobile berubah; butuh ADR baru. |
| A-05 | Tim konten dapat memproduksi materi dengan alur review tanpa alat kolaborasi tambahan pada MVP. | Perlu fitur komentar/kolaborasi (FR-CMS-12) sebelum rilis. |
| A-06 | Penilaian otomatis kualitas speaking/writing bebas teks **tidak** diperlukan untuk MVP. | Cakupan Speaking/Writing menyusut jadi latihan terpandu; klaim pemasaran harus disesuaikan. |

### 11.3 Kapasitas tim (asumsi perencanaan, bukan komitmen)

Roadmap mengasumsikan tim kecil (2–3 engineer, 1 desainer paruh waktu, 1–2 penulis konten).
Bila komposisi berbeda, roadmap wajib direvisi — bukan dipaksakan.

---

## 12. Security & Privacy Considerations

Bagian ini merangkum pertimbangan yang **wajib** tercermin di desain backend dan test plan.
Detail ada di `docs/08-security/*`.

1. **Otorisasi bukan UI.** Menyembunyikan tombol tidak dianggap kontrol. Setiap endpoint internal
   punya test negatif (peran tanpa izin → 403).
2. **Nilai belajar tidak boleh dimanipulasi klien.** XP, streak, dan status lesson hanya berubah
   dari endpoint submit yang memvalidasi attempt terhadap konten published.
3. **Perhitungan XP tahan replay.** Idempotensi per attempt + ledger append-only mencegah
   penggandaan XP lewat retry atau request berulang.
4. **Konten belum terbit tidak bocor.** Pengguna non-internal menerima `404`, bukan `403`, untuk
   konten non-published.
5. **Konten pengguna berbahaya.** Penjelasan/hint berformat disanitasi di server dan dirender tanpa
   HTML mentah — mencegah XSS yang disimpan.
6. **Unggahan tidak dipercaya.** Validasi isi (magic bytes), besar, dimensi gambar; file disajikan
   dengan `Content-Type` yang benar dan `Content-Disposition` yang aman.
7. **Empat mata pada konten.** Self-approval dilarang; ini kontrol kualitas sekaligus kontrol
   penyalahgunaan wewenang.
8. **Audit tidak bisa dihapus.** Audit log append-only, mencakup aktor, waktu, entitas, transisi.
9. **PII minimum di log.** Email, token, dan isi rekaman suara tidak masuk log.
10. **Rekaman suara adalah data sensitif.** Akses terbatas pada pemilik; dapat dihapus; retensi
    ditetapkan sebelum fitur diaktifkan di produksi.

---

## 13. Status Implementasi (Pernyataan Jujur)

| Lapisan | Status per 2026-12-08 |
| --- | --- |
| Dokumen produk (PRD ini) | ✅ Ditulis (Phase 1 deliverable) |
| Skema database | ⬜ Belum ada — direncanakan di `docs/03-database` |
| Migrasi SQLx | ⬜ Belum ada |
| API `/api/v1` | ⬜ Belum ada |
| Web learner | ⬜ Belum ada |
| Admin panel | ⬜ Belum ada |
| Mobile Android | ⬜ Belum ada |
| Test otomatis | ⬜ Belum ada |
| Fitur apa pun yang bisa dipakai pengguna | ⬜ **Tidak ada** |

Seluruh requirement pada §7 berstatus **direncanakan**. Tidak ada yang selesai. Klaim sebaliknya
melanggar `AGENTS.md` §13.

---

## 14. Acceptance Criteria (Produk)

Kriteria berikut dipakai untuk menilai apakah MVP memenuhi PRD. Format: satu kriteria = satu tes
yang dapat dijalankan dan punya hasil lulus/gagal jelas.

### 14.1 Akun & Sesi

- **AC-AUTH-01** Registrasi dengan email valid + password 10 karakter mengembalikan `201`, membuat
  akun berstatus `pending_verification`, dan mengirim tepat satu email berisi token verifikasi.
- **AC-AUTH-02** Registrasi dengan password 9 karakter mengembalikan `422` dengan pesan pada field
  `password`, dan tidak ada baris user yang dibuat.
- **AC-AUTH-03** Login dengan password salah 5 kali dalam 15 menit mengembalikan `429`; percobaan
  ke-6 dengan password **benar** juga ditolak sampai jendela waktu lewat.
- **AC-AUTH-04** Request state-changing tanpa CSRF token yang sah mengembalikan `403`; dengan
  token sah berhasil.
- **AC-AUTH-05** Setelah logout, cookie sesi lama dipakai kembali → `401`. Setelah reset password,
  sesi perangkat lain → `401`.
- **AC-AUTH-06** Refresh token mobile yang sudah dipakai sekali, jika dipakai ulang, mencabut
  seluruh keluarga token dan mengembalikan `401`.

### 14.2 Katalog & Enroll

- **AC-LANG-01** Menambahkan baris bahasa baru + satu course `published` lewat API admin membuat
  bahasa tersebut muncul di `GET /api/v1/languages` **tanpa** deploy ulang atau migrasi baru.
- **AC-LANG-02** Menghapus satu-satunya course published sebuah bahasa menghilangkan bahasa itu
  dari katalog publik pada request berikutnya.
- **AC-COURSE-01** Enroll course yang sama dua kali mengembalikan `409`; setelah `leave` lalu
  enroll ulang, progres lesson yang sudah selesai masih `completed`.
- **AC-COURSE-02** Course yang ditandai premium, diakses akun tanpa entitlement, mengembalikan
  `403` dengan body Problem Details yang sesuai kontrak — termasuk ketika request dibuat langsung
  ke API (bukan lewat UI).

### 14.3 Belajar & Progress

- **AC-LEARN-01** Pengguna menyelesaikan lesson 10 soal. `POST` submit mengembalikan `201` dengan
  XP > 0. Setelah **reload halaman**, lesson tampil `completed`, `completed_at` terisi, dan total
  XP di halaman profil sama dengan nilai yang dikembalikan submit.
- **AC-LEARN-02** Submit lesson yang sama dua kali (dua `attempt_id` berbeda) tidak menggandakan
  bonus penyelesaian pertama; XP bertambah hanya sesuai attempt kedua.
- **AC-LEARN-03** Request `GET lesson session` tidak memuat field kunci jawaban (`is_correct`,
  `correct_answer`) dalam payload mana pun.
- **AC-LEARN-04** Menjawab 5 dari 5 benar memberi skor 100% dan memicu bonus sempurna; menjawab
  3 dari 5 memberi skor 60% tanpa bonus sempurna.
- **AC-LEARN-05** Menutup browser di tengah sesi lalu membuka lagi memulihkan posisi exercise
  terakhir (bila FR-LESSON-06 diimplementasikan); bila tidak, sesi dimulai dari awal dan tidak ada
  data ganda pada `lesson_attempt`.
- **AC-PROG-01** Selesai 2 dari 4 lesson pada satu unit menampilkan progres unit 50% pada
  halaman course **dan** pada endpoint progres.
- **AC-PROG-02** Selesaikan lesson di browser A, login di browser B: progres, XP, dan streak
  identik.

### 14.4 Gamifikasi & SRS

- **AC-GAME-01** Lesson 10 soal, 7 benar, penyelesaian pertama, tidak sempurna → XP bertambah
  tepat 27 (`7×1 + 10 + 10`), dan entri ledger bertipe `lesson_answer` + `lesson_completion`.
- **AC-GAME-02** Skenario 5 hari lokal (memenuhi goal, memenuhi, gagal, gagal, memenuhi) menghasilkan
  streak yang cocok dengan test vector di dokumen gamifikasi; hari ke-4 belum mereset streak, hari
  ke-5 setelah dua hari gagal memulai dari 1.
- **AC-GAME-03** Mengubah daily goal pada pukul 23:00 lokal tidak mengubah perhitungan hari itu;
  mulai berlaku hari berikutnya.
- **AC-SRS-01** Menyelesaikan lesson berisi 5 kosakata baru membuat 5 kartu review dengan
  `due_at` sesuai SM-2; kartu muncul di `GET /api/v1/reviews/due` pada tanggal jatuh tempo, dan
  **tidak** muncul sehari sebelumnya.
- **AC-SRS-02** Menilai kartu "lupa" menjadwalkan ulang kartu lebih cepat daripada menilai
  "lancar", dengan interval yang cocok dengan tabel SM-2 terdokumentasi.

### 14.5 CMS & Editorial

- **AC-CMS-01** Editor mengirim request publish → `403`; Reviewer mengirim request publish →
  `403`; Administrator → `200`.
- **AC-CMS-02** Konten `draft` diakses lewat endpoint publik → `404`, dan tidak muncul di silabus
  mana pun.
- **AC-CMS-03** Akun dual-role (Editor + Reviewer) yang submit `in_review` lalu approve konten
  tersebut menerima `403`; akun Reviewer lain berhasil approve.
- **AC-CMS-04** Publish sebuah lesson mengubah yang terlihat pada halaman publik dalam < 1 detik,
  dan riwayat revisi menampilkan revisi baru yang immutable (percobaan edit revisi lama ditolak).
- **AC-CMS-05** Publish lesson dengan 0 exercise **atau** dengan latihan listening tanpa audio
  ditolak, dan respons memuat daftar pelanggaran per field (bukan pesan generik).
- **AC-CMS-06** Arsipkan lesson yang sudah diselesaikan 10 pengguna: lesson hilang dari silabus,
  tetapi riwayat progres 10 pengguna tersebut masih terbaca dan tidak error.
- **AC-CMS-07** Enam aksi editorial berurutan (create, submit, reject, submit, approve, publish)
  menghasilkan enam entri audit log dengan aktor dan transisi yang benar; tidak ada endpoint yang
  dapat menghapus entri tersebut.

### 14.6 Non-Fungsional

- **AC-NFR-01** Pada dataset seed standar, p95 `GET /api/v1/courses` < 300 ms dan p95 submit
  lesson < 700 ms; hasil tercatat sebagai artefak di CI.
- **AC-NFR-02** Audit axe-core pada 6 halaman inti (landing, katalog, detail course, lesson, review,
  profil) menghasilkan 0 pelanggaran `critical` dan 0 `serious`.
- **AC-NFR-03** Seluruh alur "registrasi → verifikasi → pilih bahasa → enroll → selesaikan lesson →
  lihat progres → review" dapat diselesaikan **hanya dengan keyboard**.
- **AC-NFR-04** Tidak ada string UI literal pada komponen; memindai kode dengan aturan lint yang
  disepakati menghasilkan 0 pelanggaran.
- **AC-NFR-05** Respons error produksi untuk request yang gagal tidak memuat stack trace, nama
  tabel, atau query SQL (diuji dengan snapshot respons).
- **AC-NFR-06** Menyimulasikan kegagalan di tengah transaksi submit lesson tidak meninggalkan baris
  `lesson_attempt` tanpa entri XP atau sebaliknya.
- **AC-NFR-07** Unggah file `.exe` yang diberi `Content-Type: audio/mpeg` ditolak `422`; unggah
  audio 21 MB ditolak `413`; tidak ada objek tersimpan dari kedua percobaan tersebut.

### 14.7 Kriteria penerimaan dokumen ini

- [x] Memuat Tujuan, Ruang Lingkup, Isi, Diagram Mermaid, Acceptance Criteria, Referensi.
- [x] Seluruh 7 peran pengguna tercantum beserta matriks izin.
- [x] Mencakup domain: auth, language, course, lesson, exercise, vocabulary, SRS, progress,
      gamifikasi, CMS admin, media, notification, offline, entitlement, administrasi.
- [x] Functional requirement punya ID, prioritas MoSCoW, dan kriteria verifikasi.
- [x] Non-functional requirement mencakup performa, keamanan, aksesibilitas, i18n, reliabilitas,
      privasi, kompatibilitas.
- [x] Tidak ada klaim fitur sudah diimplementasikan.
- [x] Acceptance criteria terukur dan dapat diuji (bukan "berfungsi dengan baik").
- [x] Out of scope eksplisit dengan alasan.
- [ ] **Belum**: disetujui Lead (keputusan batas MVP §2.3 dan keputusan premium/tanpa pembayaran
      §7.14 menunggu konfirmasi).

---

## 15. Referensi

Internal:

- [`../../AGENTS.md`](../../AGENTS.md) — constraint teknologi & konvensi (normatif).
- [`../README.md`](../README.md) — indeks dokumentasi & aturan kontribusi.
- [`../00-discovery/01-repository-audit.md`](../00-discovery/01-repository-audit.md) — kondisi
  environment, temuan F-01…F-10, keputusan D-01…D-09.
- [`product-vision.md`](./product-vision.md) · [`user-personas.md`](./user-personas.md) ·
  [`user-journeys.md`](./user-journeys.md) · [`feature-scope.md`](./feature-scope.md) ·
  [`roadmap.md`](./roadmap.md).

Eksternal (untuk verifikasi definisi, bukan untuk menyalin materi):

- WCAG 2.2 — <https://www.w3.org/TR/WCAG22/>
- CEFR (Common European Framework of Reference) — <https://www.coe.int/en/web/common-european-framework-reference-languages>
- OWASP ASVS — <https://owasp.org/www-project-application-security-verification-standard/>
- OWASP Top 10 (2021) — <https://owasp.org/Top10/>
- RFC 9457 Problem Details for HTTP APIs — <https://www.rfc-editor.org/rfc/rfc9457>
- SM-2 (SuperMemo 2) — <https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method>
- Dioxus 0.7 — <https://dioxuslabs.com/learn/0.7/>
- Axum 0.8 — <https://docs.rs/axum/latest/axum/>
- SQLx 0.9 — <https://docs.rs/sqlx/latest/sqlx/>
- PostgreSQL 17 — <https://www.postgresql.org/docs/17/>

> Catatan: referensi eksternal dipakai untuk **definisi dan standar**. Materi pembelajaran Lingua
> ditulis sendiri; tidak ada materi, brand, atau aset milik platform lain yang disalin.
