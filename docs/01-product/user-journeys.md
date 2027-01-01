# User Journeys — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/01-product/user-journeys.md` |
| Versi | 1.0 |
| Tanggal | 2026-12-08 (Asia/Jakarta) |
| Pemilik | Product (docs-product) |
| Status | **Direncanakan** — alur target, belum ada implementasi |
| Dokumen terkait | [`product-requirements.md`](./product-requirements.md) · [`user-personas.md`](./user-personas.md) · [`feature-scope.md`](./feature-scope.md) |
| Constraint normatif | [`../../AGENTS.md`](../../AGENTS.md) |

> Dokumen ini mendeskripsikan **alur yang dituju**. Setiap langkah menyebut requirement PRD yang
> harus memenuhinya. Tidak ada alur di sini yang sudah berjalan — belum ada API, belum ada UI.

---

## 1. Tujuan

1. **Menerjemahkan requirement menjadi urutan yang dialami manusia.** PRD menyatakan *apa*; journey
   menyatakan *dalam urutan apa, dengan keputusan apa, dan di mana pengguna bisa gagal*.
2. **Menemukan titik gesekan lebih awal.** Setiap journey mencatat *failure point* dan perilaku
   sistem saat gagal (error state wajib, bukan halaman putih).
3. **Menjadi dasar test E2E.** Setiap journey memiliki kriteria lolos yang dapat diotomasi dan
   mencakup langkah kritis, termasuk reload dan login ulang.
4. **Menetapkan state yang wajib ada.** Aturan `AGENTS.md` §6 mewajibkan setiap halaman punya
   loading, empty, error, success — journey ini menyebut kapan masing-masing muncul.
5. **Menyelaraskan lintas peran.** Journey pembelajar dan journey editorial dijelaskan dalam satu
   dokumen agar terlihat bahwa konten yang dipublikasikan adalah input bagi alur belajar.

---

## 2. Ruang Lingkup

| Termasuk | Tidak termasuk |
| --- | --- |
| 8 journey utama lintas peran (pembelajar, editorial, operasional). | Spesifikasi API, skema DB, atau signature komponen. |
| Diagram alur (Mermaid) + tabel langkah, state, dan failure point. | Wireframe visual atau design token. |
| Kriteria lolos yang dapat diuji per journey. | Estimasi waktu pengembangan. |
| Journey untuk kondisi gagal (offline, penolakan, arsip). | Alur bisnis pembayaran (di luar MVP). |

---

## 3. Daftar Journey

| ID | Journey | Persona utama | Peran sistem | Requirement terkait |
| --- | --- | --- | --- | --- |
| J-01 | Penemuan & percobaan tanpa akun | P4 Rizky | Guest | FR-LESSON-08, FR-LANG-01, FR-COURSE-02 |
| J-02 | Onboarding & registrasi | P2 Bagas | Guest → Free Learner | FR-AUTH-01, FR-AUTH-02, FR-AUTH-08 |
| J-03 | Pemilihan bahasa & kursus | P1 Nadia | Free Learner | FR-LANG-01, FR-COURSE-02, FR-COURSE-03 |
| J-04 | Mengerjakan lesson | P1, P2 | Free/Premium Learner | FR-LESSON-01..07, FR-EXER-01..05 |
| J-05 | Review harian (SRS) | P1 | Free/Premium Learner | FR-SRS-01..05 |
| J-06 | Editor membuat & mengajukan konten | P5 Dewi | Content Editor | FR-CMS-01..03, FR-CMS-07, FR-CMS-09 |
| J-07 | Reviewer meninjau & memutuskan | P6 Arif | Content Reviewer | FR-CMS-04, FR-CMS-05, FR-CMS-11 |
| J-08 | Administrator menerbitkan & menarik konten | P7 Hendra | Administrator | FR-CMS-06, FR-CMS-08, FR-CMS-10, FR-ADMIN-05 |
| J-09 | Belajar offline & sinkronisasi (Phase 8) | P2 | Free/Premium Learner (mobile) | FR-OFFLINE-01..05 |

Journey tambahan yang dicakup sebagai skenario gagal, bukan alur utama:

- **J-F1** Sesi kedaluwarsa saat mengerjakan lesson.
- **J-F2** Koneksi terputus saat submit.
- **J-F3** Konten lesson diarsipkan setelah pengguna menyelesaikannya.
- **J-F4** Akses konten premium tanpa entitlement.

---

## 4. J-01 — Penemuan & Percobaan Tanpa Akun

**Persona:** P4 Rizky. **Tujuan:** menilai kelayakan produk dalam < 60 detik tanpa mendaftar.
**Permukaan:** web publik (SSR).

```mermaid
flowchart TD
    A["Landing / katalog publik"] --> B{"Bahasa apa saja<br/>yang tersedia?"}
    B -->|"katalog dari DB,<br/>hanya yang punya course published"| C["Daftar bahasa + jumlah unit & lesson nyata"]
    C --> D["Pilih bahasa"]
    D --> E["Detail course: silabus, estimasi durasi, prasyarat"]
    E --> F{"Coba latihan?"}
    F -->|"ya"| G["Lesson demo: 3 exercise, tanpa akun"]
    F -->|"tidak"| H["Kembali ke katalog"]
    G --> I["Jawab soal (dinilai server)"]
    I --> J["Lihat benar/salah + penjelasan"]
    J --> K{"Masih ada soal?"}
    K -->|"ya"| I
    K -->|"tidak"| L["Ringkasan demo + ajakan simpan progres"]
    L --> M["Registrasi (J-02)"]
    M --> N["Progres disimpan"]

    style G fill:#e8f4ea
    style L fill:#fff4e5
    style N fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State yang wajib tampil | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Buka landing | Render SSR dengan katalog dari DB; hanya bahasa dengan ≥ 1 course `published`. | Loading (skeleton), empty (belum ada konten: pesan jujur, bukan kartu palsu), success. | 5xx → halaman error dengan tombol coba lagi; tidak menampilkan katalog kosong sebagai "belum ada bahasa" bila penyebabnya error. |
| 2 | Lihat katalog | Menampilkan nama bahasa (Indonesia + nama asli), jumlah unit/lesson **nyata** dari query. | Success. | — |
| 3 | Pilih bahasa | Filter course per bahasa. | Loading, empty (bahasa belum punya course published → tidak boleh muncul di katalog sama sekali). | — |
| 4 | Buka detail course | Menampilkan silabus unit+lesson, estimasi, level, prasyarat, penanda premium. | Loading, empty (course tanpa lesson tidak boleh published — dijaga FR-CMS-07). | 404 untuk slug tidak dikenal dengan halaman 404 yang menawarkan kembali ke katalog. |
| 5 | Mulai lesson demo | Membuat sesi demo anonim; tidak menyimpan progres. | Loading, success. | Bila lesson demo tidak tersedia → sembunyikan tombol (jangan tombol mati). |
| 6 | Menjawab soal | Menilai di server, mengembalikan hasil + `explanation`. | Success per soal; error (soal gagal dinilai) dengan opsi coba lagi tanpa kehilangan jawaban. | Timeout → tawarkan ulangi; jangan menandai jawaban sebagai benar. |
| 7 | Ringkasan demo | Menampilkan jumlah benar dan ajakan registrasi yang menjelaskan manfaat konkret. | Success. | — |

**Titik gesekan yang harus dihindari**

- Tombol "Mulai belajar" yang terlihat aktif tetapi memaksa login saat ditekan tanpa peringatan
  sebelumnya (melanggar prinsip P-9).
- Katalog menampilkan bahasa tanpa konten sehingga pengguna masuk ke halaman kosong.
- Demo yang meminta email di tengah jalan.

**Kriteria lolos (AC-J01)**

1. Guest membuka halaman detail course dan melihat jumlah lesson yang sama dengan jumlah baris
   `lesson` berstatus `published` untuk course tersebut (diverifikasi dengan query independen).
2. Guest menyelesaikan 3 soal demo; setelah itu tidak ada baris progres, XP, atau kartu review yang
   tercipta untuk pengguna mana pun (diverifikasi lewat query DB setelah alur).
3. Tidak ada tombol/pautan yang terlihat aktif namun menghasilkan 401/403 tanpa penjelasan
   sebelumnya, pada seluruh halaman yang dapat diakses Guest.

---

## 5. J-02 — Onboarding & Registrasi

**Persona:** P2 Bagas. **Tujuan:** sampai ke lesson pertama secepat mungkin tanpa mengorbankan
keamanan. **Permukaan:** web (mobile-first) dan mobile.

```mermaid
flowchart TD
    A["Ajakan daftar dari demo / landing"] --> B["Form registrasi: email + password"]
    B --> C{"Validasi klien:<br/>format email, panjang sandi"}
    C -->|"tidak valid"| B
    C -->|"valid"| D["POST /api/v1/auth/register"]
    D --> E{"Server: email sudah dipakai?"}
    E -->|"ya"| F["409 + pesan pada field email<br/>(tanpa membocorkan status akun lain)"]
    F --> B
    E -->|"tidak"| G["201 · akun pending_verification<br/>email verifikasi dikirim"]
    G --> H["Layar: cek email Anda"]
    H --> I{"Pengguna klik tautan verifikasi"}
    I -->|"token valid"| J["Akun active"]
    I -->|"token kedaluwarsa"| K["410 · kirim ulang"]
    K --> H
    J --> L["Onboarding singkat:<br/>nama tampilan + daily goal"]
    L --> M["Pilih bahasa (J-03)"]
    M --> N["Lesson pertama dimulai"]

    subgraph Opsional["Pintasan yang diizinkan"]
        P["Verifikasi bisa ditunda:<br/>boleh mencoba lesson demo"],
        Q["Namun enroll & simpan progres<br/>butuh akun active"]
    end

    style G fill:#e8f4ea
    style J fill:#e8f4ea
    style N fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Registrasi | Validasi format + kekuatan sandi (min 10, cek daftar sandi umum); hash Argon2id di `spawn_blocking`. | Loading (tombol disabled + indikator), error per field, success. | 422 menampilkan pesan per field; 409 untuk email terpakai; 429 bila rate limit. |
| 2 | Kirim email verifikasi | Job latar (FR-NOTIF-04), token sekali pakai 24 jam. | Success + instruksi jelas. | Bila pengiriman gagal, akun tetap dibuat tetapi UI menampilkan tombol "kirim ulang" dan status "email belum terkirim". |
| 3 | Verifikasi | Validasi token; transisi `pending_verification` → `active`. | Loading, success, error (kedaluwarsa/tidak valid) dengan jalur kirim ulang. | 410 → tampilkan tombol kirim ulang; token bekas → pesan jelas. |
| 4 | Onboarding | Menyimpan `display_name`, `timezone` (default `Asia/Jakarta`), `daily_goal_xp` (default 20), `ui_locale` (default `id`). | Success; bisa dilewati untuk field opsional. | Gagal simpan → tetap boleh lanjut; preferensi bisa diubah di profil. |
| 5 | Menuju katalog | Redirect ke pemilihan bahasa dengan konteks segar. | — | — |

**Titik gesekan yang harus dihindari**

- Form registrasi 8 field. Cukup email + password; sisanya di onboarding setelah akun aktif.
- Verifikasi email sebagai tembok yang menghalangi semua penggunaan. Pengguna `pending_verification`
  boleh melihat katalog dan mencoba demo, tetapi tidak boleh enroll atau menyimpan progres.
- Pesan error yang membocorkan apakah sebuah email terdaftar. Registrasi dengan email terpakai
  mengembalikan `409` dengan pesan yang tidak mengonfirmasi keberadaan akun secara berlebihan
  (mis. "Email ini sudah digunakan. Coba masuk atau atur ulang sandi.") — keputusan akhir menyusul
  di `docs/08-security/threat-model.md`.

**Kriteria lolos (AC-J02)**

1. Registrasi email valid + sandi 10 karakter → `201`, akun `pending_verification`, tepat 1 email
   verifikasi terkirim (diverifikasi lewat SMTP uji).
2. Sandi 9 karakter → `422` dengan pesan pada field `password`; tidak ada baris user baru.
3. Klik tautan verifikasi → akun `active`; klik tautan yang sama untuk kedua kalinya → `410` dan
   akun tetap `active` (tidak error).
4. Setelah onboarding, daily goal tersimpan dan tampil konsisten pada halaman profil dan pada
   header setelah reload.

---

## 6. J-03 — Pemilihan Bahasa & Kursus

**Persona:** P1 Nadia. **Tujuan:** menemukan course yang tepat dan enroll tanpa ragu.
**Permukaan:** web learner.

```mermaid
flowchart TD
    A["Login berhasil"] --> B{"Sudah punya enrollment?"}
    B -->|"ya"| C["Dashboard: lanjutkan course terakhir"]
    B -->|"tidak"| D["Katalog bahasa"]
    D --> E["Pilih bahasa"]
    E --> F["Daftar course per level<br/>A1..C2 + pemetaan framework"]
    F --> G["Detail course:<br/>silabus, prasyarat, gratis/premium"]
    G --> H{"Prasyarat terpenuhi?"}
    H -->|"tidak"| I["Tampilkan syarat + tautan ke course prasyarat<br/>(bukan tombol mati)"]
    H -->|"ya"| J{"Premium & punya entitlement?"}
    J -->|"tidak"| K["Tampilkan penanda premium +<br/>penjelasan cara mendapat akses"]
    J -->|"ya"| L["Tombol Enroll"]
    L --> M["POST enroll"]
    M --> N{"Sudah enroll?"}
    N -->|"ya"| O["409 → arahkan ke course"]
    N -->|"tidak"| P["201 · enrollment aktif"]
    P --> Q["Lesson pertama dapat dibuka"]

    style P fill:#e8f4ea
    style Q fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Dashboard | Bila ada enrollment: tampilkan course terakhir + progres + kartu review due. Bila belum: tampilkan katalog. | Loading, empty (belum enroll: ajakan memilih bahasa), error. | Gagal muat progres → tampilkan error parsial; jangan reset progres ke 0. |
| 2 | Katalog | Menampilkan hanya bahasa dengan course published. | Loading, empty. | — |
| 3 | Daftar course | Urut level; tampilkan penanda premium & prasyarat. | Loading, empty (bahasa dengan 0 course published tidak muncul). | — |
| 4 | Detail course | Silabus, estimasi, prasyarat, CTA sesuai keadaan. | Loading, error 404 untuk slug tidak dikenal. | 404 → halaman dengan tautan ke katalog. |
| 5 | Enroll | Membuat enrollment unik per (user, course) dalam transaksi. | Loading pada tombol, success (redirect ke lesson pertama), error. | 409 → arahkan ke course (bukan error mentah); 403 premium → tampilkan penjelasan entitlement. |

**Titik gesekan yang harus dihindari**

- Tombol Enroll aktif untuk course premium tanpa entitlement. Harus ditampilkan sebagai penanda
  dengan penjelasan, bukan tombol yang gagal saat ditekan.
- Prasyarat yang hanya berupa ikon gembok tanpa menyebut course apa yang harus diselesaikan.
- Kehilangan progres saat re-enroll setelah `leave`.

**Kriteria lolos (AC-J03)**

1. Enroll dua kali pada course yang sama → `409`; UI mengarahkan ke course, bukan menampilkan error
   mentah.
2. `leave` lalu enroll ulang → lesson yang pernah selesai tetap `completed` dan progres unit tidak
   turun.
3. Course dengan prasyarat belum terpenuhi menampilkan nama course prasyarat dan persentase yang
   dibutuhkan; tidak ada tombol yang dapat ditekan untuk membuka lesson terkunci.

---

## 7. J-04 — Mengerjakan Lesson

**Persona:** P1, P2. **Tujuan:** menyelesaikan lesson, memahami kesalahan, mendapat progres yang
tersimpan. **Permukaan:** web learner dan mobile.

```mermaid
flowchart TD
    A["Buka lesson dari silabus"] --> B{"Akses lolos?<br/>1 published · 2 prasyarat · 3 entitlement · 4 akun active"}
    B -->|"tidak"| C["404 / 403 / status locked<br/>dengan alasan yang bisa ditindaklanjuti"]
    B -->|"ya"| D{"Ada sesi in_progress?"}
    D -->|"ya"| E["Lanjutkan dari exercise terakhir"]
    D -->|"tidak"| F["Mulai sesi baru: exercise 1 dari N"]
    E --> G["Tampilkan exercise"]
    F --> G
    G --> H["Pengguna menjawab"]
    H --> I["POST submit jawaban"]
    I --> J{"Dinilai server"}
    J -->|"benar"| K["Feedback benar + explanation"]
    J -->|"salah"| L["Feedback salah + jawaban benar + explanation"]
    K --> M{"Masih ada exercise?"}
    L --> M
    M -->|"ya"| G
    M -->|"tidak"| N["POST selesai lesson<br/>(transaksi: attempt + XP + progres + kartu review)"]
    N --> O["Ringkasan: skor, XP, progres unit, kartu baru"]
    O --> P["Reload / buka profil"]
    P --> Q["Progres & XP konsisten"]

    style N fill:#fff4e5
    style Q fill:#e8f4ea
```

**Urutan pemeriksaan akses (wajib, tidak boleh diacak — PRD §8.4)**

1. Lesson ada dan berstatus `published` → jika tidak, `404`.
2. Prasyarat keterbukaan lesson terpenuhi → jika tidak, status `locked` dengan alasan.
3. Entitlement premium (bila lesson premium) → jika tidak, `403`.
4. Akun `active` → jika tidak, `403` dengan arahan verifikasi.

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Buka lesson | Memeriksa 4 syarat akses berurutan. | Loading, error (dengan alasan spesifik), locked (dengan tombol menuju prasyarat). | 404/403/locked sesuai urutan; tidak pernah menampilkan halaman kosong. |
| 2 | Resume atau mulai | Membaca sesi `in_progress`; bila ada, memulihkan posisi. | Loading, success. | Sesi tidak ditemukan → mulai baru tanpa duplikasi attempt. |
| 3 | Tampilkan exercise | Mengirim prompt tanpa kunci jawaban. | Success; progress indikator "3 dari 10". | Payload tanpa `is_correct`/`correct_answer` (diuji AC-LEARN-03). |
| 4 | Jawab | Submit jawaban; server menilai. | Loading pada tombol, feedback, error yang dapat dicoba ulang. | Timeout → tawarkan ulangi; jawaban tidak dihitung benar. |
| 5 | Feedback | Menampilkan benar/salah + `explanation` + jawaban benar bila salah. | Success. | Bila `explanation` kosong, jangan render blok kosong. |
| 6 | Selesaikan lesson | Transaksi atomik: attempt, XP ledger, progres, kartu review. | Loading, success ringkasan. | Bila gagal → tidak ada perubahan parsial; pesan jelas + opsi coba lagi. |
| 7 | Verifikasi | Reload halaman dan buka profil. | Success. | — |

**Failure point yang dirancang eksplisit**

| Failure | Perilaku sistem |
| --- | --- |
| **J-F1** Sesi kedaluwarsa saat lesson | Attempt yang sudah dinilai tetap tersimpan (sudah di-commit per jawaban). Setelah login ulang, pengguna kembali ke posisi terakhir. Tidak ada XP yang hilang. |
| **J-F2** Koneksi putus saat submit | Jawaban disimpan di antrean lokal (mobile: event idempoten; web: retry dengan `attempt_id` sama). Server mengabaikan duplikat; XP tidak berlipat. |
| **J-F3** Lesson diarsipkan setelah diselesaikan | Progres lama tetap terbaca; halaman lesson menampilkan status arsip yang jelas; skor dan XP tidak berubah. |
| **J-F4** Konten premium tanpa entitlement | `403` dengan `type` Problem Details terdokumentasi; UI menampilkan penjelasan akses, bukan error generik. |

**Kriteria lolos (AC-J04)**

1. Menyelesaikan lesson 10 soal → `201`; setelah **reload**, lesson `completed` dan total XP di
   profil sama dengan yang dikembalikan submit.
2. Payload sesi lesson tidak memuat kunci jawaban pada request pertama maupun setelah resume.
3. Submit ulang attempt yang sama (retry jaringan) tidak menggandakan XP (idempoten).
4. Menjawab 7 benar dari 10 dengan penyelesaian pertama → XP bertambah tepat 27
   (`7×1 + 10 + 10`), dan ringkasan menampilkan rincian yang dapat dicocokkan.
5. Menutup browser di soal 5 lalu membuka lagi → posisi dipulihkan; bila fitur resume belum aktif,
   sesi dimulai dari awal **tanpa** baris attempt ganda.

---

## 8. J-05 — Review Harian (Spaced Repetition)

**Persona:** P1 Nadia. **Tujuan:** mengulang tepat waktu dengan beban wajar.
**Permukaan:** web learner dan mobile.

```mermaid
flowchart TD
    A["Dashboard / notifikasi<br/>'12 kartu menunggu'"] --> B["Buka Review"]
    B --> C["GET due cards<br/>due_at <= now (zona pengguna)<br/>dibatasi kuota harian"]
    C --> D{"Ada kartu due?"}
    D -->|"tidak"| E["Empty state jujur:<br/>'Tidak ada yang jatuh tempo hari ini'<br/>+ tanggal berikutnya"]
    D -->|"ya"| F["Tampilkan sisi depan kartu"]
    F --> G["Pengguna menilai:<br/>lupa / bingung / ingat / lancar"]
    G --> H["POST review (kualitas 0-5 dipetakan)"]
    H --> I["SM-2 hitung interval baru"]
    I --> J{"Kualitas = lupa?"}
    J -->|"ya"| K{"Sudah N kali<br/>di sesi ini?"}
    K -->|"belum"| L["Sisipkan kembali ke antrean sesi"]
    K -->|"sudah"| M["Jadwalkan ulang hari ini/besok"]
    J -->|"tidak"| M
    L --> F
    M --> N{"Kuota / antrean habis?"}
    N -->|"belum"| F
    N -->|"sudah"| O["Ringkasan sesi:<br/>jumlah kartu, akurasi, retensi perkiraan"]

    style C fill:#fff4e5
    style O fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Masuk review | Menghitung kartu due terhadap zona waktu pengguna + kuota. | Loading, empty (dengan tanggal due berikutnya), success. | Gagal hitung → error dengan tombol coba lagi; **jangan** menampilkan antrean kosong sebagai "tidak ada kartu" bila penyebabnya error. |
| 2 | Tampilkan kartu | Sisi depan: istilah/target. Tidak menampilkan jawaban sebelum dinilai. | Success. | — |
| 3 | Nilai diri | 4 tombol dengan label Indonesia; dapat dioperasikan keyboard (NFR-A11Y-02) dan ramah target sentuh mobile ≥ 44 px. | Success (kartu berikutnya), loading singkat, error bila simpan gagal. | Gagal simpan → kartu tidak lanjut; tawarkan ulang; jangan menghitung sebagai sudah direview. |
| 4 | Hitung jadwal | SM-2 memakai parameter dari konfigurasi. | — | — |
| 5 | Ulangi "lupa" | Menyisipkan kartu kembali ke sesi, maksimal N kali (konfigurasi). | Success. | Bila batas tercapai, kartu dijadwalkan untuk besok dan UI menjelaskan alasannya. |
| 6 | Ringkasan | Menampilkan jumlah kartu dinilai dan perkiraan beban besok. | Success. | — |

**Titik gesekan yang harus dihindari**

- Enam tombol penilaian (terlalu banyak pilihan). Batas 4 tingkat agar keputusan cepat.
- Empty state yang menyiratkan pengguna bersalah ("Kamu belum review hari ini!") padahal tidak ada
  kartu yang jatuh tempo.
- Kartu "lupa" yang terus dikembalikan tanpa batas sehingga sesi tidak pernah selesai.

**Kriteria lolos (AC-J05)**

1. Menyelesaikan lesson berisi 5 kosakata baru → 5 kartu terbentuk; kartu **tidak** muncul di
   `GET due` satu hari sebelum `due_at`, dan muncul pada tanggal jatuh tempo.
2. Menilai "lupa" menghasilkan interval berikutnya lebih pendek daripada menilai "lancar", sesuai
   tabel SM-2 yang terdokumentasi.
3. Review dapat diselesaikan sepenuhnya dengan keyboard; tidak ada tombol yang hanya dapat ditekan
   dengan mouse.
4. Kartu yang disuspend tidak muncul di antrean due dan tidak dihitung pada statistik retensi.

---

## 9. J-06 — Editor Membuat & Mengajukan Konten

**Persona:** P5 Dewi. **Tujuan:** menulis satu lesson utuh dan mengajukannya tanpa kejutan validasi.
**Permukaan:** admin panel (`/admin`).

```mermaid
flowchart TD
    A["Login admin (peran Editor)"] --> B["Buat lesson baru<br/>status: draft"]
    B --> C["Isi metadata:<br/>judul, unit, keterampilan, estimasi"]
    C --> D["Tambah exercise (6-12)"]
    D --> E["Panel validasi live:<br/>kunci jawaban · audio · transkrip · alt text · explanation"]
    E --> F{"Ada pelanggaran?"}
    F -->|"ya"| G["Tampilkan daftar per field<br/>dengan tautan langsung"]
    G --> D
    F -->|"tidak"| H["Simpan draft<br/>(autosave)"]
    H --> I["Pratinjau sebagai learner"]
    I --> J["Submit → in_review"]
    J --> K["POST transition: draft → in_review"]
    K --> L{"Transisi sah &<br/>bukan konten sendiri<br/>yang di-approve?"}
    L -->|"tidak"| M["409/403 + alasan<br/>(status tetap draft)"]
    L -->|"ya"| N["Status: in_review<br/>masuk antrean Reviewer"]
    N --> O{"Reviewer memutuskan"}
    O -->|"reject"| P["Kembali ke draft + catatan"]
    P --> C
    O -->|"approve"| Q["Status: approved<br/>menunggu publikasi"]
    Q --> R["Tidak ada aksi Editor lanjutan<br/>selain revisi (kembali ke draft)"]

    style J fill:#e8f4ea
    style N fill:#e8f4ea
    style Q fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Akses admin | Memeriksa peran Editor/Reviewer/Admin di backend (bukan hanya menu). | Loading, 403 dengan penjelasan bila peran tidak memadai. | 403 → halaman "akses ditolak" yang menyebut peran yang dibutuhkan. |
| 2 | Buat lesson | Membuat entitas `draft` dengan `created_by = actor`. | Loading, success. | — |
| 3 | Isi metadata | Validasi field wajib; unit & keterampilan dari pilihan tertutup. | Error per field, success. | — |
| 4 | Tambah exercise | Menyimpan per tipe dengan `schema_version`; validasi payload JSONB. | Loading per item, error per item (tanpa membuang item lain). | Payload tidak valid → `422` dengan field yang salah; tidak ada item setengah tersimpan. |
| 5 | Panel validasi | Menjalankan aturan kelayakan secara inkremental. | Success (0 pelanggaran), warning (peringatan non-blokir), error (pelanggaran). | — |
| 6 | Simpan draft | Autosave; draf tetap dapat disunting. | Indikator "tersimpan pada HH:MM". | Autosave gagal → peringatan jelas + tombol simpan manual; jangan diam-diam kehilangan perubahan. |
| 7 | Submit | Transisi `draft` → `in_review`, mencatat `submitted_by` dan waktu. | Loading, success, error transisi. | 409 bila transisi tidak sah (mis. konten sudah `in_review`); 422 bila validasi gagal. |
| 8 | Setelah reject | Status kembali `draft`; catatan Reviewer terlihat per field. | Success. | — |

**Titik gesekan yang harus dihindari**

- Validasi yang baru muncul saat publish. Panel harus menampilkan hasil selama menulis.
- Kehilangan draft karena sesi kedaluwarsa. Perubahan harus tersimpan otomatis dan pemulihan setelah
  login ulang.
- Tombol Approve/Publish yang dirender untuk Editor lalu gagal di backend. Sesuai `AGENTS.md` §2,
  otorisasi tetap di backend, tetapi UI **tidak boleh** berpura-pura menawarkan aksi yang tidak
  diizinkan; tombol tidak dirender dan alasannya dijelaskan.
- Catatan penolakan yang tidak melekat pada lokasi temuan.

**Kriteria lolos (AC-J06)**

1. Editor mencoba publish langsung → `403`; mencoba approve → `403`; kedua percobaan tercatat di
   audit log sebagai percobaan ditolak.
2. Draft dengan 1 audio tanpa transkrip menampilkan pelanggaran pada panel **sebelum** submit, dan
   submit ditolak `422` dengan daftar pelanggaran per field.
3. Menyunting draft tidak mengubah konten `published` yang sedang dipakai (byte-identik pada endpoint
   publik).
4. Setelah reject dengan 2 catatan per field, Editor melihat kedua catatan pada posisi yang benar
   setelah login ulang.

---

## 10. J-07 — Reviewer Meninjau & Memutuskan

**Persona:** P6 Arif. **Tujuan:** memutuskan cepat dengan bukti, tanpa meninjau ulang seluruh isi.
**Permukaan:** admin panel.

```mermaid
flowchart TD
    A["Login admin (peran Reviewer)"] --> B["Antrean review<br/>urut waktu tunggu"]
    B --> C["Buka konten<br/>status: in_review"]
    C --> D{"Konten milik sendiri?"}
    D -->|"ya"| E["Tombol approve dinonaktifkan<br/>+ penjelasan four-eyes"]
    D -->|"tidak"| F["Tampilkan panel validasi<br/>(harus 0 pelanggaran blokir)"]
    F --> G["Baca konten + checklist:<br/>akurasi · ejaan · romanisasi · konsistensi · kesulitan"]
    G --> H{"Temuan?"}
    H -->|"ada"| I["Tolak: catatan wajib >= 10 karakter<br/>per field"]
    I --> J["POST transition: in_review → draft"]
    J --> K["Status: draft · catatan terkirim ke Editor"]
    H -->|"tidak"| L["Setujui"]
    L --> M["POST transition: in_review → approved"]
    M --> N["Status: approved<br/>menunggu publikasi Administrator"]
    K --> O["Audit log tercatat"]
    N --> O

    style M fill:#fff4e5
    style N fill:#e8f4ea
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Akses antrean | Menampilkan konten `in_review` yang dapat ia tinjau; menyembunyikan/menandai konten miliknya. | Loading, empty ("tidak ada yang menunggu"), success. | — |
| 2 | Buka konten | Menampilkan isi, panel validasi, dan riwayat (versi sebelumnya). | Loading, error 404 bila konten berubah status di tengah jalan. | 409 bila konten sudah tidak `in_review`; UI memuat ulang antrean. |
| 3 | Cek kepemilikan | Membandingkan `submitted_by` dengan aktor. | State khusus: approve disabled + alasan. | Backend tetap menolak `403` bila dipaksa. |
| 4 | Baca & checklist | Menyimpan hasil checklist per konten (bila diaktifkan). | Success. | — |
| 5 | Tolak | Validasi catatan ≥ 10 karakter per field temuan. | Error bila catatan kurang; success setelah valid. | 422 bila catatan kosong. |
| 6 | Setujui | Transisi `in_review` → `approved`, mencatat `reviewed_by`. | Loading, success. | 403 self-approval; 409 transisi tidak sah. |

**Titik gesekan yang harus dihindari**

- Menampilkan tombol approve pada konten milik sendiri, lalu menolak di backend — membuang waktu dan
  menyesatkan (melanggar P-9).
- Antrean tanpa urutan sehingga konten lama terlewat.
- Catatan penolakan yang hanya bisa ditulis sebagai satu blok teks tanpa lokasi.
- Checklist yang terasa formalitas: setiap item harus punya konsekuensi bila tidak dicentang.

**Kriteria lolos (AC-J07)**

1. Reviewer membuka konten yang ia submit sendiri → tombol approve tidak tersedia dengan penjelasan;
   pemanggilan API langsung tetap `403`.
2. Tolak tanpa catatan → `422`; dengan catatan 9 karakter → `422`; dengan 10 karakter → transisi
   berhasil dan Editor melihat catatan pada field yang tepat.
3. Setelah approve, konten muncul di daftar `approved` milik Administrator dan **tidak** terlihat di
   endpoint publik sampai dipublikasikan.
4. Setiap approve/reject menghasilkan tepat satu entri audit log dengan aktor dan transisi yang
   benar.

---

## 11. J-08 — Administrator Menerbitkan & Menarik Konten

**Persona:** P7 Hendra. **Tujuan:** menerbitkan dengan aman dan menarik konten bermasalah tanpa
merusak progres pengguna. **Permukaan:** admin panel.

```mermaid
flowchart TD
    A["Login admin (peran Administrator)"] --> B["Daftar konten approved"]
    B --> C["Buka konten + pratinjau learner"]
    C --> D{"Yakin terbitkan?"}
    D -->|"tidak"| E["Kembali ke daftar"]
    D -->|"ya"| F["Konfirmasi: dampak & ringkasan"]
    F --> G["POST publish"]
    G --> H{"Validasi kelayakan terbit lolos?"}
    H -->|"tidak"| I["422 + daftar pelanggaran<br/>(status tetap approved)"]
    H -->|"ya"| J["Buat revisi immutable<br/>status: published"]
    J --> K["Konten tampil di katalog publik"]
    K --> L["Audit log tercatat"]

    K --> M{"Laporan masalah konten"}
    M -->|"ya"| N["Buka konten · arsipkan"]
    N --> O["Konfirmasi eksplisit:<br/>'Konten hilang dari katalog.<br/>Progres pengguna TIDAK dihapus.'"]
    O --> P["POST archive · status: archived"]
    P --> Q["Konten hilang dari katalog<br/>progres lama tetap terbaca"]
    Q --> L

    subgraph Rev["Revisi konten terbit"]
        R["Editor buat draft revisi"]
        S["published tetap hidup<br/>sampai revisi dipublikasikan"]
        T["Revisi baru dipublikasikan<br/>revisi lama tetap tersimpan"]
    end

    J --> R
    R --> S
    S --> T

    style J fill:#e8f4ea
    style Q fill:#fff4e5
```

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Daftar approved | Menampilkan konten siap terbit dengan pratinjau. | Loading, empty, success. | — |
| 2 | Pratinjau | Merender seperti learner (tanpa menyimpan progres). | Success. | — |
| 3 | Konfirmasi | Menampilkan ringkasan dampak (mis. "Konten akan terlihat oleh semua pengguna"). | Modal konfirmasi. | — |
| 4 | Publish | Validasi ulang kelayakan; membuat revisi immutable; mengaktifkan publikasi. | Loading, success (dengan nomor revisi), error validasi. | 422 dengan daftar pelanggaran; 409 bila status berubah. |
| 5 | Verifikasi publik | Konten tampil di katalog & silabus. | Success. | Bila tidak tampil < 1 detik, ini bug, bukan sesuatu yang ditunggu. |
| 6 | Arsip | Mengubah status; tidak menghapus progres; mencatat alasan. | Konfirmasi eksplisit dengan pernyataan dampak. | 409 bila status bukan `published`. |
| 7 | Revisi | Draft revisi hidup berdampingan dengan versi published. | Success. | — |

**Titik gesekan yang harus dihindari**

- Tombol arsip/hapus tanpa konfirmasi yang menyebut dampak.
- Menarik konten dengan menghapus baris sehingga progres pengguna menjadi error.
- Publikasi yang tidak segera terlihat (cache tanpa invalidasi) sehingga operator menekan publish
  berulang kali.
- Tidak ada jejak siapa yang menerbitkan.

**Kriteria lolos (AC-J08)**

1. Publish mengubah konten publik dalam < 1 detik; menekan publish dua kali tidak menghasilkan dua
   revisi published aktif (satu menjadi revisi aktif, yang lain ditolak atau idempoten).
2. Publish dari status `draft` → `409`; dari `approved` → `200`.
3. Arsipkan lesson yang sudah diselesaikan oleh ≥ 10 pengguna: lesson hilang dari silabus, tetapi
   riwayat progres kesepuluh pengguna tersebut masih dapat dibuka tanpa error dan menampilkan status
   arsip.
4. Setiap publish dan arsip menghasilkan entri audit log dengan aktor, waktu, entitas, dan transisi.

---

## 12. J-09 — Belajar Offline & Sinkronisasi (Mobile, Phase 8)

**Persona:** P2 Bagas. **Tujuan:** tetap belajar tanpa jaringan tanpa memalsukan hasil.
**Permukaan:** aplikasi Android.

```mermaid
sequenceDiagram
    participant U as Pengguna
    participant M as Aplikasi Android
    participant L as Penyimpanan Lokal
    participant A as API Server

    U->>M: Pilih "Unduh course untuk offline"
    M->>A: GET ukuran unduhan (estimasi)
    A-->>M: ukuran + daftar lesson/audio
    M-->>U: Tampilkan ukuran, minta konfirmasi
    U->>M: Setujui
    M->>A: Unduh manifest + audio + teks
    A-->>M: Paket konten
    M->>L: Simpan paket + versi konten
    M-->>U: "Siap offline"

    Note over U,A: Mode pesawat
    U->>M: Kerjakan lesson
    M->>L: Simpan attempt + event (event_id UUID)
    M-->>U: Feedback lokal (dinilai dari kunci jawaban terunduh)

    Note over U,A: Koneksi pulih
    M->>A: POST events (batch, idempoten by event_id)
    A-->>M: Diterima / ditolak + alasan
    M->>L: Tandai tersinkron
    M-->>U: "10 dari 10 tersinkron"
```

**Catatan desain penting**

- Aplikasi **boleh** menilai latihan secara lokal untuk memberi umpan balik cepat, tetapi server
  tetap memutuskan hasil akhir. Bila server menolak (mis. konten sudah diarsipkan), event ditandai
  gagal permanen dengan alasan yang dapat ditampilkan — tidak diulang selamanya.
- Event membawa `event_id` (UUID) yang dibuat klien; server menyimpan dengan kunci unik sehingga
  pengiriman berulang aman.
- XP dari event offline baru diberikan setelah server menerima dan memvalidasi event.

| # | Langkah | Sistem melakukan | State wajib | Bila gagal |
| --- | --- | --- | --- | --- |
| 1 | Unduh course | Melaporkan ukuran sebelum konfirmasi; mengunduh paket. | Loading dengan progres, error dengan sisa ruang, success. | Ruang tidak cukup → pesan jelas tanpa mengunduh sebagian yang menggantung. |
| 2 | Belajar offline | Menilai dari kunci jawaban lokal; menyimpan event. | Success lokal; indikator "belum tersinkron". | Konten kedaluwarsa (versi berbeda) → tandai dan minta sinkron. |
| 3 | Sinkronisasi | Mengirim batch event idempoten. | Loading, sukses (n/total), gagal sebagian dengan rincian. | Event ditolak → status gagal permanen + alasan; tidak retry tanpa akhir. |
| 4 | Verifikasi | XP dan progres muncul setelah sinkron; reload tidak menggandakan. | Success. | — |

**Kriteria lolos (AC-J09)**

1. Mode pesawat: pengguna menyelesaikan 1 lesson offline; 10 event tertunda terlihat sebagai
   "belum tersinkron".
2. Koneksi pulih: 10/10 tersinkron; total XP bertambah **tepat** sesuai aturan, tidak berlipat.
3. Mengirim ulang event yang sama 3 kali → server menyimpan 1 event dan XP tidak bertambah lagi.
4. Event dengan `lesson_id` tidak dikenal → ditandai gagal permanen dengan alasan, tidak diulang
   selamanya.
5. Tidak ada token akses yang tersimpan di plaintext (diperiksa saat review keamanan).

---

## 13. Journey Map: Emosi & Titik Keputusan

Journey map meringkas pengalaman pembelajar P1/P2 dari sudut pandang emosi dan keputusan. Kolom
"risiko" adalah tempat produk paling mungkin kehilangan pengguna.

```mermaid
journey
    title Perjalanan pembelajar: dari penemuan sampai kebiasaan (14 hari)
    section Penemuan
      Melihat tautan: 3: Rizky
      Mencoba demo: 4: Rizky
      Ragu mendaftar: 3: Rizky
    section Aktivasi
      Registrasi: 3: Bagas
      Verifikasi email: 2: Bagas
      Onboarding singkat: 4: Bagas
      Lesson pertama selesai: 5: Bagas
    section Pembentukan kebiasaan
      Hari 2-3 kembali: 3: Nadia
      Melihat progres naik: 4: Nadia
      Review SRS pertama: 3: Nadia
      Kehilangan streak hari ke-5: 2: Bagas
      Kembali hari ke-7: 3: Bagas
    section Pendalaman
      Menyelesaikan unit: 5: Nadia
      Menemukan kelemahan spesifik: 4: Nadia
      Merasa progres nyata: 5: Nadia
```

| Fase | Pertanyaan pengguna | Yang harus dijawab produk | Risiko utama | Mitigasi |
| --- | --- | --- | --- | --- |
| Penemuan | "Ini untuk saya?" | Katalog jujur + demo nyata. | Katalog menampilkan bahasa tanpa isi. | Hanya tampilkan bahasa dengan course published (FR-LANG-01). |
| Aktivasi | "Apakah saya bisa?" | Lesson pertama selesai < 10 menit. | Onboarding panjang, verifikasi menghalangi. | Form minimal, demo tetap bisa, onboarding 2 field. |
| Kebiasaan | "Apakah ini layak dilanjutkan?" | Progres terlihat meningkat; target harian jelas. | Streak terasa menghukum; sesi terpotong menghapus progres. | Toleransi 2 hari (PRD §8.2); resume sesi (FR-LESSON-06). |
| Pendalaman | "Apakah saya benar-benar maju?" | Metrik per keterampilan; retensi kartu. | Angka naik tanpa kemampuan naik. | XP hanya dari attempt; retensi diukur (North Star). |

---

## 14. Matriks State Wajib per Halaman

`AGENTS.md` §6 mewajibkan loading, empty, error, success. Matriks ini memastikan tidak ada halaman
yang lupa salah satunya.

| Halaman | Loading | Empty | Error | Success | Catatan kritis |
| --- | --- | --- | --- | --- | --- |
| Katalog bahasa | Skeleton 3 kartu | "Belum ada bahasa yang tersedia" + penjelasan | Error + coba lagi | Grid bahasa | Empty hanya bila benar-benar kosong, bukan saat error. |
| Detail course | Skeleton silabus | Course tanpa lesson tidak boleh published | 404 dengan tautan katalog | Silabus + CTA | 404 ≠ 403. |
| Lesson (sesi) | Skeleton exercise | Tidak berlaku (lesson selalu punya exercise) | Error + ulangi | Exercise + indikator posisi | Tidak ada kunci jawaban di payload. |
| Ringkasan lesson | Spinner singkat | — | Error simpan + opsi coba lagi | Skor, XP, kartu baru | Idempoten terhadap retry. |
| Review | Skeleton kartu | "Tidak ada yang jatuh tempo" + tanggal berikutnya | Error + coba lagi | Kartu + 4 tombol | Empty tidak boleh menyalahkan pengguna. |
| Profil | Skeleton statistik | Statistik nol ditampilkan sebagai nol, bukan kosong | Error parsial | Statistik + pengaturan | Jangan tampilkan angka palsu saat error. |
| Dashboard | Skeleton kartu progres | "Belum ada course" + CTA katalog | Error parsial per widget | Course + due cards | Error satu widget tidak boleh meruntuhkan halaman. |
| Admin antrean review | Skeleton daftar | "Tidak ada yang menunggu" | Error + coba lagi | Daftar terurut | Urutan berdasarkan waktu tunggu. |
| Admin editor konten | Skeleton form | — | Error per field + panel validasi | Form + validasi hijau | Autosave dengan indikator waktu. |
| Admin audit log | Skeleton tabel | "Belum ada aktivitas" | Error + coba lagi | Tabel + filter | Append-only, tanpa tombol hapus. |

---

## 15. Acceptance Criteria (Dokumen Journey)

- **AC-JRN-01** Dokumen memuat minimal 9 journey (J-01…J-09) dengan diagram Mermaid untuk setiap
  alur utama.
- **AC-JRN-02** Setiap langkah pada setiap journey memetakan ke minimal satu ID requirement di PRD
  §7; pemetaan diverifikasi saat review.
- **AC-JRN-03** Setiap journey memiliki minimal 3 kriteria lolos yang dapat diotomasi (bukan
  pernyataan kualitatif).
- **AC-JRN-04** Setiap journey menyebut minimal satu *failure point* dan perilaku sistem saat gagal.
- **AC-JRN-05** Matriks state (§14) mencakup seluruh halaman yang disebut di journey, dan setiap
  halaman memiliki keempat state atau penjelasan mengapa satu state tidak berlaku.
- **AC-JRN-06** Journey editorial (J-06, J-07, J-08) menunjukkan pemisahan peran: Editor tidak
  publish, Reviewer tidak publish, Administrator tidak approve, dan self-approval ditolak.
- **AC-JRN-07** Journey J-04 mencantumkan urutan pemeriksaan akses 4 langkah sesuai PRD §8.4 dan
  tidak mengizinkan urutan berbeda.
- **AC-JRN-08** Journey J-05 memastikan empty state tidak menyalahkan pengguna dan menyebut tanggal
  jatuh tempo berikutnya.
- **AC-JRN-09** Dokumen tidak mengklaim satu pun alur sudah berjalan; tidak ada screenshot atau
  tautan ke implementasi yang tidak ada.

---

## 16. Referensi

Internal:

- [`../../AGENTS.md`](../../AGENTS.md) — §6 state wajib frontend, §7 aturan mobile, §9 aturan API.
- [`product-requirements.md`](./product-requirements.md) — requirement dan acceptance criteria.
- [`user-personas.md`](./user-personas.md) — persona dan konteksnya.
- [`product-vision.md`](./product-vision.md) — prinsip desain P-1…P-10.
- [`feature-scope.md`](./feature-scope.md) — fase di mana tiap journey menjadi mungkin.
- `../02-architecture/system-architecture.md` (belum ditulis) — konteks teknis alur.
- `../07-learning-engine/*` (belum ditulis) — detail mesin lesson, SRS, gamifikasi.

Eksternal (definisi standar):

- RFC 9457 Problem Details — <https://www.rfc-editor.org/rfc/rfc9457>
- WCAG 2.2 — <https://www.w3.org/TR/WCAG22/>
- SM-2 — <https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method>
- Mermaid — <https://mermaid.js.org/syntax/flowchart.html>
