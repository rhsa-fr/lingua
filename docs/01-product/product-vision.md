# Visi Produk — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/01-product/product-vision.md` |
| Versi | 1.0 |
| Tanggal | 2026-12-08 (Asia/Jakarta) |
| Pemilik | Product (docs-product) |
| Status | **Direncanakan** — dokumen arah produk; belum ada kode aplikasi |
| Dokumen terkait | [`product-requirements.md`](./product-requirements.md) · [`user-personas.md`](./user-personas.md) · [`roadmap.md`](./roadmap.md) |
| Constraint normatif | [`../../AGENTS.md`](../../AGENTS.md) |

> **Catatan nama.** "Lingua" adalah **codename** yang dapat diganti lewat konfigurasi
> (`AGENTS.md` §1). Dokumen ini tidak menetapkan nama merek final, logo, atau identitas visual
> publik. Semua referensi merek harus berasal dari konfigurasi, bukan ditulis di kode.

---

## 1. Tujuan

Dokumen ini menetapkan arah produk yang menjadi **penyaring keputusan**: ketika ada dua opsi
implementasi yang sama-sama layak secara teknis, visi inilah yang memutuskan mana yang dipilih.

Tujuan spesifik:

1. Menyatakan masalah yang layak diselesaikan dan untuk siapa — tanpa bahasa pemasaran kosong.
2. Menetapkan positioning terhadap kategori produk yang sudah ada, termasuk posisi yang **sengaja
   tidak** diambil.
3. Mengunci prinsip desain produk yang dapat dipakai menolak fitur ("ini bertentangan dengan
   prinsip X").
4. Menetapkan metrik keberhasilan yang jujur: apa yang diukur, bagaimana, dan apa yang **tidak**
   diklaim.
5. Menjelaskan diferensiasi yang berasal dari arsitektur dan proses, bukan dari slogan.

Dokumen ini **tidak** memuat requirement rinci (ada di
[`product-requirements.md`](./product-requirements.md)), tidak memuat jadwal (ada di
[`roadmap.md`](./roadmap.md)), dan tidak memuat desain teknis (ada di `docs/02-architecture`).

---

## 2. Ruang Lingkup

| Termasuk | Tidak termasuk |
| --- | --- |
| Arah jangka panjang produk dan alasan di baliknya. | Daftar fitur dengan prioritas dan ID (ada di PRD & `feature-scope.md`). |
| Positioning dan anti-positioning. | Analisis harga, proyeksi pendapatan, ukuran pasar. |
| Prinsip desain produk sebagai alat keputusan. | Panduan visual, design token, spesifikasi komponen (ada di `docs/05-frontend`). |
| Metrik keberhasilan dan cara mengukurnya. | Target angka pemasaran atau klaim pertumbuhan. |
| Diferensiasi berbasis arsitektur/proses yang dapat diverifikasi. | Perbandingan fitur dengan kompetitor secara rinci. |

---

## 3. Problem Statement

### 3.1 Masalah inti

Orang Indonesia yang ingin belajar bahasa asing **sudah punya akses tak terbatas ke materi**, dan
justru itulah masalahnya. Kelimpahan materi tanpa urutan, tanpa penilaian, dan tanpa jejak progres
membuat pembelajar mandiri berputar-putar: menonton, membaca, mencatat — lalu tidak tahu apakah
kemampuannya benar-benar naik.

Tiga kegagalan yang berulang:

| Kegagalan | Yang dialami pengguna | Akar masalah produk |
| --- | --- | --- |
| **Tanpa jenjang** | Bingung harus mulai dari mana; melompat antar materi; mengulang hal yang sudah bisa. | Tidak ada model kurikulum yang menyatakan prasyarat dan posisi pengguna. |
| **Tanpa umpan balik** | Salah tanpa tahu kenapa salah; benar tanpa tahu apakah benar karena paham atau kebetulan. | Latihan tidak dinilai, atau dinilai tanpa penjelasan. |
| **Tanpa bukti kemajuan** | Merasa sudah belajar berjam-jam tetapi tidak bisa menunjukkan kemampuan apa pun. | Progres tidak diukur sebagai perubahan kemampuan, hanya sebagai waktu terpakai. |

Kegagalan ini diperkuat oleh konteks lokal:

- Penjelasan tata bahasa tersedia dalam bahasa Inggris, padahal pemula butuh penjelasan dalam
  bahasanya sendiri agar beban kognitif tidak berlipat dua.
- Materi berbiaya berlangganan valuta asing terasa mahal bagi pelajar dan mahasiswa.
- Koneksi tidak selalu stabil, sehingga aplikasi yang sepenuhnya bergantung jaringan mudah
  ditinggalkan di perjalanan.

### 3.2 Akibat bila masalah tidak diselesaikan

Pengguna berhenti bukan karena tidak termotivasi, tetapi karena **tidak ada sinyal bahwa usahanya
berdampak**. Berhentinya terasa seperti kegagalan pribadi padahal itu kegagalan desain produk.

---

## 4. Visi

> **Setiap orang yang belajar bahasa asing di Indonesia punya satu tempat yang jujur tentang
> posisinya, jelas tentang langkah berikutnya, dan tidak pernah membiarkannya menebak-nebak.**

"Jujur" dalam kalimat di atas punya arti teknis, bukan retoris:

- **Jujur tentang posisi** — progres dihitung dari latihan yang benar-benar dinilai, bukan dari
  jumlah halaman dibuka. Jika Speaking belum dilatih, metrik Speaking menunjukkan nol dan UI
  menjelaskan mengapa.
- **Jujur tentang langkah berikutnya** — prasyarat lesson dinyatakan, bukan disembunyikan; lesson
  yang terkunci menampilkan alasan yang dapat ditindaklanjuti.
- **Jujur tentang batas produk** — MVP tidak mengklaim menilai pelafalan otomatis; ia menyediakan
  latihan terpandu dan mengatakannya sebagai latihan terpandu.

### 4.1 Visi 3 tahun (arah, bukan komitmen tanggal)

Visi berikut mengarahkan prioritas. Tidak ada tanggal yang dijanjikan; urutan pencapaian ada di
[`roadmap.md`](./roadmap.md).

1. **Satu jalur belajar yang utuh untuk bahasa pertama.** Pengguna dapat menyelesaikan satu level
   penuh (mis. A1) dengan progres yang dapat dipercaya dan konten berbahasa Indonesia.
2. **Empat keterampilan terlacak terpisah.** Listening, Speaking, Reading, Writing bukan hiasan
   halaman profil, melainkan sumbu yang memengaruhi konten yang disarankan.
3. **Konten tumbuh tanpa deploy.** Menambah bahasa atau kursus adalah pekerjaan editorial, bukan
   pekerjaan rilis perangkat lunak.
4. **Kualitas konten terkendali proses.** Setiap materi melewati peninjauan empat mata sebelum
   terlihat pengguna.
5. **Mobile sebagai warga kelas satu.** Pengalaman Android dirancang sebagai aplikasi belajar,
   bukan situs yang diperkecil.

---

## 5. Misi

Misi menjawab *bagaimana* visi dicapai dalam batas yang kita terima:

1. **Bangun satu jalur yang dalam sebelum katalog yang lebar.** Satu bahasa dengan kurikulum
   lengkap sampai A1 lebih bernilai daripada tujuh bahasa dengan tiga lesson pemancing.
2. **Nilai jawaban di server.** Setiap angka yang dilihat pengguna dihitung dari attempt yang
   tersimpan; klien tidak pernah menjadi sumber kebenaran.
3. **Selalu beri penjelasan.** Latihan tanpa `explanation` dianggap konten yang belum selesai.
4. **Ukur kemampuan, bukan waktu.** Metrik utama adalah butir yang dikuasai dan retensi, bukan
   durasi aplikasi dibuka.
5. **Jaga alur editorial.** Konten tidak pernah menyentuh pengguna tanpa melewati peninjauan dan
   publikasi yang tercatat.
6. **Rancang untuk koneksi yang tidak sempurna** sejak dari model data (event idempoten), bukan
   ditambal dengan spinner.

---

## 6. Positioning

### 6.1 Kategori dan posisi

**Kategori:** platform pembelajaran bahasa asing mandiri (self-paced), berbasis kurikulum, untuk
pembelajar Indonesia.

**Posisi satu kalimat:** *platform belajar bahasa asing berbahasa Indonesia yang mengutamakan
kejelasan progres dan kedalaman materi, bukan jumlah bahasa atau gamifikasi berlebihan.*

```mermaid
quadrantChart
    title Peta posisi produk (dimensi produk, bukan data pasar)
    x-axis "Gamifikasi ringan" --> "Gamifikasi berat"
    y-axis "Kedalaman materi dangkal" --> "Kedalaman materi dalam"
    quadrant-1 "Konten dalam + gamifikasi berat"
    quadrant-2 "Konten dalam + gamifikasi ringan"
    quadrant-3 "Konten dangkal + gamifikasi ringan"
    quadrant-4 "Konten dangkal + gamifikasi berat"
    "Lingua (target)": [0.30, 0.80]
    "Aplikasi latihan harian": [0.85, 0.35]
    "Kursus daring formal": [0.15, 0.70]
    "Aplikasi kuis kosakata": [0.60, 0.20]
```

Posisi yang dituju berada di kuadran **konten dalam + gamifikasi ringan**: gamifikasi dipakai
sebagai penopang konsistensi (streak, daily goal, XP), bukan sebagai tujuan permainan.

> **Peringatan interpretasi.** Diagram di atas adalah **peta keputusan produk** pada dua dimensi
> yang kita definisikan sendiri. Ia bukan hasil riset pasar, bukan data pangsa pasar, dan tidak
> boleh dikutip sebagai bukti kompetitif.

### 6.2 Untuk siapa kita dibangun

Prioritas utama (detail di [`user-personas.md`](./user-personas.md)):

1. **Pelajar/mahasiswa 16–24 tahun** yang butuh bahasa untuk studi dan pekerjaan, dengan anggaran
   terbatas dan waktu belajar terpotong-potong.
2. **Pekerja muda 23–32 tahun** yang belajar 10–20 menit per hari dan butuh bukti progres untuk
   motivasi.
3. **Persiapan ujian terstandar** (JLPT/HSK/TOPIK/IELTS) yang butuh latihan berjenjang, bukan
   sekadar kuis acak.

Bukan target utama MVP: lembaga/institusi (multi-tenant), anak-anak prasekolah, dan pelajar yang
mencari sertifikasi resmi.

### 6.3 Anti-positioning (yang sengaja tidak kita lakukan)

| Tidak menjadi | Alasan |
| --- | --- |
| Aplikasi permainan dengan pelajaran sebagai selingan | Gamifikasi yang menjadi tujuan menggeser fokus dari penguasaan materi; sulit diukur keberhasilannya. |
| Perpustakaan materi tanpa penilaian | Bertentangan langsung dengan problem statement: tanpa penilaian, tidak ada bukti progres. |
| Pasar konten pihak ketiga | Butuh moderasi, revenue share, dan kurasi yang belum kita punya. |
| Pengganti kursus bersertifikat | Klaim kesetaraan dengan sertifikasi berimplikasi hukum dan tidak dapat dipertanggungjawabkan. |
| "AI tutor" sebagai nilai jual utama | Nilai utama kita adalah kurikulum dan penilaian yang dapat diuji, bukan jawaban model yang belum terverifikasi. |

---

## 7. Diferensiasi

Diferensiasi harus dapat diverifikasi dari repository, bukan dari materi pemasaran.

| # | Diferensiasi | Bukti yang dapat diperiksa |
| --- | --- | --- |
| D-1 | **Penjelasan dalam Bahasa Indonesia sebagai standar konten**, bukan terjemahan opsional. | Validasi publish menolak grammar point tanpa penjelasan Indonesia (FR-CMS-07). |
| D-2 | **Penilaian server-authoritative dan idempoten.** XP tidak bisa digandakan lewat retry atau manipulasi klien. | Ledger XP append-only + kunci idempotensi attempt; diuji di AC-LEARN-02. |
| D-3 | **Kurikulum sebagai data, bukan kode.** Bahasa dan kursus dikelola operator; tidak ada `match` bahasa yang menjadi sumber kebenaran katalog. | AC-LANG-01: bahasa baru muncul tanpa deploy ulang. |
| D-4 | **Alur editorial empat mata yang ditegakkan backend.** Self-approval ditolak dengan `403`, bukan sekadar disembunyikan. | AC-CMS-03 + matriks test otorisasi. |
| D-5 | **Empat keterampilan diukur terpisah dan tidak dipalsukan.** Speaking tidak diklaim "dinilai AI" bila belum ada penilai yang tervalidasi. | PRD §6.4 + §10 (speech scoring out of scope). |
| D-6 | **Konten immersive tanpa aset pihak lain.** Materi ditulis sendiri; tidak menyalin brand/aset platform lain. | Aturan lisensi di `AGENTS.md` §4 + review konten. |
| D-7 | **Dirancang untuk jaringan tidak stabil.** Model event idempoten sejak awal, bukan retrofit. | FR-OFFLINE-02 + ADR-0006. |

Yang **bukan** diferensiasi (dan tidak boleh dipakai sebagai klaim): "gratis", "lengkap",
"terbaik", "revolusioner", jumlah bahasa, ukuran katalog, atau kecepatan rilis.

---

## 8. Prinsip Desain Produk

Prinsip berikut adalah alat keputusan. Setiap prinsip disertai **konsekuensi konkret** dan
**uji penolakan** — fitur yang gagal uji penolakan tidak dibangun, sekalipun terlihat menarik.

### P-1 — Progres harus jujur sebelum menyenangkan

Angka yang ditampilkan harus berasal dari pekerjaan yang benar-benar dinilai.

- **Konsekuensi:** XP hanya dari attempt tersimpan; tidak ada XP untuk login, membuka halaman, atau
  berbagi tautan.
- **Uji penolakan:** *Apakah angka ini bisa bertambah tanpa pengguna menyelesaikan latihan?* Jika
  ya, desainnya salah.

### P-2 — Latihan tanpa penjelasan belum selesai

Jawaban benar/salah bukan akhir; pengguna harus tahu *mengapa*.

- **Konsekuensi:** `explanation` adalah bagian dari kelayakan publish untuk latihan yang punya
  kesalahan umum.
- **Uji penolakan:** *Jika pengguna menjawab salah, apakah ia tahu apa yang harus diperbaiki?* Jika
  tidak, konten belum boleh terbit.

### P-3 — Server adalah sumber kebenaran; klien adalah tampilan

- **Konsekuensi:** penilaian, XP, streak, gating, dan progres dihitung backend. Mobile mengirim
  event idempoten, bukan state akhir.
- **Uji penolakan:** *Apakah klien dapat mengubah angka ini dengan memodifikasi request?* Jika ya,
  desainnya salah.

### P-4 — Kurikulum adalah data

- **Konsekuensi:** bahasa, kursus, unit, lesson, exercise disimpan di database; penambahan tidak
  memerlukan rilis aplikasi.
- **Uji penolakan:** *Apakah menambah bahasa ke-8 membutuhkan perubahan kode?* Jika ya, desainnya
  salah.

### P-5 — Belajar tidak dihukum

- **Konsekuensi:** tidak ada mekanisme kehilangan progres karena berhenti; streak punya toleransi
  dua hari gagal berturut-turut; tidak ada "energi" yang habis dan memaksa berhenti; menjawab salah
  tidak mengurangi XP.
- **Uji penolakan:** *Apakah desain ini membuat pengguna yang kembali setelah seminggu merasa
  dihukum?* Jika ya, desainnya salah.
- **Batasan yang diakui:** prinsip ini **tidak** berarti tidak ada konsekuensi. Progres yang tidak
  tercapai tidak diberi XP. Itu bukan hukuman, itu kejujuran.

### P-6 — Satu bahasa selesai lebih baik daripada tujuh bahasa setengah jadi

- **Konsekuensi:** prioritas konten ke kedalaman jalur pertama; katalog yang menampilkan bahasa
  tanpa course published tidak ditampilkan.
- **Uji penolakan:** *Apakah penambahan ini memperlebar katalog tanpa memperdalam jalur?* Jika ya,
  tunda.

### P-7 — Konten tidak sampai ke pengguna tanpa peninjauan

- **Konsekuensi:** workflow status tertutup, self-approval ditolak backend, publish menghasilkan
  revisi immutable.
- **Uji penolakan:** *Apakah jalur ini memungkinkan satu orang menerbitkan kontennya sendiri?*
  Jika ya, ada celah kontrol.

### P-8 — Aksesibilitas adalah definisi "selesai", bukan polish

- **Konsekuensi:** keyboard-only untuk alur inti, kontras teruji, transkrip audio, alt text wajib
  sebelum publish, target sentuh ≥ 44 px.
- **Uji penolakan:** *Apakah alur ini dapat diselesaikan tanpa mouse dan tanpa melihat warna?*
  Jika tidak, belum selesai.

### P-9 — Tampilkan keterbatasan, jangan sembunyikan

- **Konsekuensi:** fitur yang belum ada tidak menampilkan tombol mati; status "segera hadir" harus
  disertai penjelasan; klaim kemampuan Speaking dinyatakan sebagai latihan terpandu.
- **Uji penolakan:** *Apakah UI menjanjikan sesuatu yang tidak dilakukan backend?* Jika ya, itu
  bug, bukan copy.

### P-10 — Sederhana di permukaan, ketat di data

- **Konsekuensi:** jumlah tipe exercise dijaga (8 tipe MVP); setiap tipe punya skema berversie.
  Menambah tipe = keputusan produk, bukan konfigurasi bebas.
- **Uji penolakan:** *Apakah penambahan ini menambah tipe entitas baru tanpa membawa kemampuan
  belajar baru?* Jika ya, itu variasi, bukan kemampuan.

---

## 9. Metrik Keberhasilan

Metrik dipilih karena **dapat memengaruhi keputusan**. Metrik yang tidak akan mengubah prioritas
tidak diukur.

### 9.1 North Star Metric

**Butir latihan yang dikuasai per pengguna aktif mingguan** — jumlah exercise/kartu yang dijawab
benar dan kemudian masih benar pada review berikutnya (retensi), bukan jumlah soal yang pernah
dijawab.

Alasan pemilihan: metrik ini tidak dapat dinaikkan dengan menambah notifikasi, memperpanjang sesi,
atau membuat UI lebih menarik tanpa benar-benar membuat orang belajar. Metrik ini juga menolak
skenario "pengguna membuka aplikasi 30 kali sehari tetapi tidak menyelesaikan apa pun".

### 9.2 Metrik pendukung

| Metrik | Definisi operasional | Kenapa diukur | Ambang awal yang memicu tindakan |
| --- | --- | --- | --- |
| **Aktivasi** | Persentase akun terverifikasi yang menyelesaikan minimal 1 lesson dalam 7 hari sejak registrasi. | Mengukur apakah onboarding mengantar ke nilai pertama. | < 40% → tinjau ulang alur onboarding, bukan menambah fitur. |
| **Retensi D7** | Persentase pengguna yang kembali dan menyelesaikan minimal 1 lesson pada hari ke-7 setelah aktivasi. | Mengukur apakah kebiasaan terbentuk. | < 20% → tinjau panjang lesson & daily goal default. |
| **Retensi D30** | Idem pada hari ke-30. | Mengukur ketahanan kebiasaan. | < 10% → tinjau kurva kesulitan konten & mekanisme review. |
| **Penyelesaian lesson** | Rasio lesson `completed` terhadap lesson `started`. | Mendeteksi lesson terlalu panjang/sulit. | < 60% → pecah lesson; periksa titik drop-off per exercise. |
| **Akurasi per tipe exercise** | Persentase benar per tipe. | Mendeteksi exercise yang membingungkan vs terlalu mudah. | Tipe < 40% atau > 95% selama 2 minggu → tinjau desain tipe/level. |
| **Retensi kartu SRS (7 hari)** | Persentase kartu yang masih diingat pada review ≥ 7 hari setelah pembelajaran. | Validasi bahwa SM-2 bekerja untuk pengguna kita. | < 70% → tinjau interval awal & kualitas penilaian diri. |
| **Beban review** | Rata-rata jumlah kartu due per pengguna aktif. | Mencegah antrean menumpuk yang membuat pengguna berhenti. | > 3× rata-rata sesi → tinjau batas kartu baru per hari. |
| **Waktu konten menunggu review** | Median waktu dari `in_review` ke keputusan Reviewer. | Mengukur kesehatan operasi konten. | > 5 hari kerja → tambah kapasitas reviewer / perkecil ukuran unit review. |
| **Kegagalan publish** | Persentase percobaan publish yang ditolak validasi. | Mengukur kualitas proses editorial. | > 20% → perbaiki checklist penulis, bukan melonggarkan validasi. |

### 9.3 Metrik yang **tidak** dipakai sebagai ukuran keberhasilan

| Metrik | Alasan ditolak |
| --- | --- |
| Jumlah bahasa di katalog | Mendorong katalog lebar tanpa kedalaman (bertentangan P-6). |
| Total waktu di aplikasi | Dapat dinaikkan tanpa pembelajaran nyata; bertentangan dengan North Star. |
| Jumlah notifikasi terkirim | Mengukur pengiriman, bukan hasil belajar. |
| Jumlah streak terpanjang | Rentan dimanipulasi lewat tugas trivial; bukan bukti penguasaan. |
| Jumlah pendaftaran | Tidak memberi tahu apakah ada nilai yang didapat. |

### 9.4 Baseline dan kejujuran data

- **Saat ini tidak ada baseline.** Belum ada pengguna, belum ada data. Ambang pada §9.2 adalah
  **hipotesis awal** yang harus ditinjau setelah 4 minggu data nyata tersedia.
- Tidak ada angka retensi/pengguna/pertumbuhan yang boleh ditampilkan kepada publik atau investor
  sampai ada pengukuran yang dapat diaudit.
- Setiap dashboard metrik wajib menyertakan definisi operasional dan jendela waktu; angka tanpa
  definisi tidak dipakai dalam keputusan.

---

## 10. Prinsip Non-Goal (apa yang visi ini tolak)

| Usulan yang sering muncul | Keputusan | Alasan berbasis prinsip |
| --- | --- | --- |
| Tambah 10 bahasa sebelum bahasa pertama selesai | **Tolak** | P-6. Katalog lebar tanpa kedalaman membuang usaha pengguna. |
| Tombol "AI tutor" di setiap lesson | **Tolak (MVP)** | P-9. Belum ada desain biaya, moderasi, dan kualitas jawaban; menjanjikan lebih dari yang dapat dipertanggungjawabkan. |
| Sistem nyawa/energi yang habis | **Tolak** | P-5. Menghukum pengguna karena berlatih terlalu banyak. |
| Menampilkan skor pelafalan dari model yang belum divalidasi | **Tolak (MVP)** | P-1 + P-9. Skor yang salah lebih merugikan daripada tidak ada skor. |
| Menyembunyikan tombol admin untuk kontrol akses | **Tolak** | P-3. Kontrol akses adalah izin backend, bukan visibilitas UI. |
| Leaderboard aktif secara default | **Tolak** | P-5. Perbandingan publik dapat menurunkan motivasi pemula; hanya opt-in, di belakang feature flag. |
| Menandai fitur "selesai" karena UI-nya ada | **Tolak** | `AGENTS.md` §13. UI tanpa backend berfungsi adalah klaim palsu. |

---

## 11. Risiko Visi & Asumsi yang Bisa Membatalkannya

Visi yang tidak punya kondisi gugur adalah dogma. Berikut kondisi yang membuat visi perlu direvisi.

| # | Risiko | Tanda peringatan | Respons bila terjadi |
| --- | --- | --- | --- |
| V-R1 | Pengguna sebenarnya lebih menghargai gamifikasi berat daripada kedalaman materi. | Retensi rendah pada desain gamifikasi ringan, tetapi naik signifikan pada eksperimen gamifikasi berat. | Revisi §6.3 & P-5 lewat keputusan Lead; jangan diam-diam menambah mekanik permainan. |
| V-R2 | Kedalaman satu bahasa memakan waktu lebih lama dari kapasitas tim konten. | Tidak ada level penuh setelah 2 siklus rilis konten. | Perkecil cakupan level (mis. A1 dipersempit ke 6 unit inti), bukan menambah bahasa. |
| V-R3 | Penjelasan Bahasa Indonesia tidak cukup untuk bahasa dengan tata bahasa sangat berbeda (JA/KO/ZH). | Akurasi latihan rendah konsisten pada bahasa tersebut. | Tambahkan lapisan penjelasan kontrastif; jangan pura-pura strukturnya sama dengan bahasa Eropa. |
| V-R4 | Mobile tidak dapat divalidasi karena tidak ada perangkat/emulator. | Phase 8 tidak dapat keluar dari status "belum terverifikasi". | Rilis web lebih dulu; jangan klaim mobile siap. |
| V-R5 | Metrik North Star terlalu mahal dihitung pada MVP. | Query retensi > 5 detik atau butuh tabel baru yang tidak ada. | Turunkan sementara ke "butir benar yang diulang ≥ 1 kali", catat penyederhanaannya. |
| V-R6 | Tim tidak sanggup menjaga alur editorial empat mata. | Waktu tunggu review membengkak > 10 hari. | Tambah reviewer atau perkecil unit review; **jangan** melonggarkan aturan self-approval. |

---

## 12. Diagram: Dari Visi ke Keputusan

```mermaid
flowchart TD
    V["Visi<br/>satu tempat yang jujur tentang posisi belajar"]
    M["Misi<br/>kurikulum dalam, penilaian server, penjelasan wajib"]
    P["10 Prinsip Desain<br/>P-1 .. P-10"]
    POS["Positioning<br/>konten dalam + gamifikasi ringan"]
    NG["Non-Goal<br/>tanpa AI tutor, tanpa energi, tanpa skor palsu"]

    FR["Functional Requirements<br/>PRD §7"]
    NFR["Non-Functional Requirements<br/>PRD §9"]
    SCOPE["Feature Scope & MoSCoW"]
    ROAD["Roadmap Phase 0-9"]

    V --> M
    V --> POS
    M --> P
    P --> NG
    POS --> NG
    P --> FR
    P --> NFR
    NG --> SCOPE
    FR --> SCOPE
    NFR --> SCOPE
    SCOPE --> ROAD
```

Diagram ini menunjukkan rantai yang harus dapat ditelusuri: **setiap requirement harus dapat
dijejaki ke minimal satu prinsip**, dan setiap prinsip harus punya konsekuensi yang terlihat di
requirement atau non-goal. Requirement yang tidak dapat dijejaki ke prinsip mana pun adalah
kandidat untuk dipotong.

---

## 13. Acceptance Criteria (Dokumen Visi)

Kriteria untuk menilai apakah visi ini *bekerja* sebagai alat, bukan sekadar ada:

- **AC-VIS-01** Setiap dari 10 prinsip (§8) memiliki konsekuensi konkret dan uji penolakan yang
  dapat dipakai menolak fitur tanpa diskusi ulang dari nol.
- **AC-VIS-02** Seluruh requirement `Must` di PRD §7 dapat dipetakan ke minimal satu prinsip atau
  North Star; pemetaan ini diperiksa saat review PRD dan disimpan sebagai catatan.
- **AC-VIS-03** Setiap item di §10 (non-goal) menyebut prinsip yang menolaknya, sehingga penolakan
  tidak bergantung pada preferensi individu.
- **AC-VIS-04** Tidak ada angka pengguna, retensi, atau pertumbuhan yang diklaim sebagai fakta di
  dalam dokumen ini maupun di materi turunannya (diverifikasi saat review konten).
- **AC-VIS-05** Nama "Lingua" hanya muncul sebagai codename; tidak ada komponen UI, aset, atau
  konfigurasi yang mengunci nama ini tanpa jalur konfigurasi (diverifikasi saat Phase 2 scaffolding).
- **AC-VIS-06** Metrik North Star (§9.1) memiliki definisi operasional yang dapat dihitung dari
  data yang benar-benar akan disimpan (attempt + review card), bukan dari data yang tidak ada.
- **AC-VIS-07** Enam kondisi gugur di §11 memiliki tanda peringatan yang dapat diamati dari data
  atau status proyek, bukan dari opini.
- **AC-VIS-08** Dokumen ini disetujui Lead sebelum Phase 2 dimulai. Bila belum disetujui, Phase 2
  boleh berjalan untuk infrastruktur tetapi tidak untuk fitur produk baru.

---

## 14. Referensi

Internal:

- [`../../AGENTS.md`](../../AGENTS.md) — identitas proyek, constraint teknologi, aturan dokumentasi.
- [`../README.md`](../README.md) — indeks dokumentasi & aturan kontribusi.
- [`../00-discovery/01-repository-audit.md`](../00-discovery/01-repository-audit.md) — kondisi
  nyata environment, temuan F-01…F-10, keputusan D-01…D-09.
- [`product-requirements.md`](./product-requirements.md) — requirement rinci dan acceptance criteria
  produk.
- [`user-personas.md`](./user-personas.md) — siapa yang dilayani dan kebutuhannya.
- [`user-journeys.md`](./user-journeys.md) — bagaimana visi terwujud dalam alur nyata.
- [`feature-scope.md`](./feature-scope.md) — apa yang masuk MVP dan apa yang tidak.
- [`roadmap.md`](./roadmap.md) — urutan pencapaian.

Eksternal (untuk definisi standar, tidak untuk menyalin materi):

- CEFR — <https://www.coe.int/en/web/common-european-framework-reference-languages>
- WCAG 2.2 — <https://www.w3.org/TR/WCAG22/>
- SM-2 — <https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method>
- Dioxus 0.7 — <https://dioxuslabs.com/learn/0.7/>
