# User Personas — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/01-product/user-personas.md` |
| Versi | 1.0 |
| Tanggal | 2026-12-08 (Asia/Jakarta) |
| Pemilik | Product (docs-product) |
| Status | **Direncanakan** — persona adalah hipotesis kerja, belum divalidasi riset lapangan |
| Dokumen terkait | [`product-requirements.md`](./product-requirements.md) · [`product-vision.md`](./product-vision.md) · [`user-journeys.md`](./user-journeys.md) |
| Constraint normatif | [`../../AGENTS.md`](../../AGENTS.md) |

> **Pernyataan kejujuran.** Persona di dokumen ini **bukan** hasil wawancara pengguna. Belum ada
> pengguna, belum ada riset. Persona ini adalah **hipotesis terstruktur** yang diturunkan dari
> problem statement di PRD, dipakai untuk mengambil keputusan desain yang konsisten sampai ada data
> nyata. Setiap persona punya bagian "Asumsi yang bisa salah" — jika data bertentangan, persona
> direvisi, bukan dipertahankan.
>
> Tidak ada statistik demografis yang diklaim sebagai fakta pasar. Angka yang muncul adalah
> **rentang perencanaan** (mis. usia 16–24) yang dipakai untuk menetapkan target desain, bukan
> hasil survei.

---

## 1. Tujuan

1. **Menghindari desain untuk "semua orang".** Setiap keputusan UI dan prioritas fitur diuji
   terhadap persona konkret, bukan terhadap pembayang abstrak.
2. **Menghubungkan peran teknis dengan manusia.** Peran sistem (Guest, Free Learner, dst.) dipetakan
   ke orang yang sebenarnya memakainya, beserta konteks dan batasannya.
3. **Menjelaskan konflik kepentingan** antarpersona sehingga trade-off diputuskan sadar, bukan
   kebetulan. Contoh: Content Editor ingin cepat terbit, Content Reviewer ingin kualitas terjaga,
   Learner ingin tidak melihat konten yang salah.
4. **Menetapkan kriteria keberhasilan per persona** yang dapat diuji melalui task-based usability
   test atau metrik produk.
5. **Menjadi dasar skenario uji** di [`user-journeys.md`](./user-journeys.md) dan test E2E.

---

## 2. Ruang Lingkup

| Termasuk | Tidak termasuk |
| --- | --- |
| 7 persona yang memetakan seluruh peran sistem. | Segmentasi pasar, ukuran segmen, potensi pendapatan. |
| Demografi perencanaan, tujuan, frustrasi, konteks perangkat. | Riset kompetitor per segmen. |
| Kebutuhan fitur yang dapat dipetakan ke FR di PRD. | Rancangan visual, wireframe, atau design token. |
| Anti-persona (siapa yang tidak dilayani). | Rencana akuisisi pengguna / pemasaran. |
| Asumsi yang bisa salah + cara mengujinya. | Klaim validasi yang belum dilakukan. |

---

## 3. Peta Persona

```mermaid
flowchart LR
    subgraph Belajar["Sisi Pembelajar"]
        P1["P1 · Nadia<br/>Mahasiswa persiapan JLPT<br/>Free Learner"]
        P2["P2 · Bagas<br/>Pekerja muda, 15 menit/hari<br/>Free → Premium Learner"]
        P3["P3 · Sari<br/>Profesional, butuh speaking<br/>Premium Learner"]
        P4["P4 · Rizky<br/>Penjelajah katalog<br/>Guest"]
    end

    subgraph Kelola["Sisi Internal"]
        P5["P5 · Dewi<br/>Penulis materi<br/>Content Editor"]
        P6["P6 · Arif<br/>Peninjau bahasa<br/>Content Reviewer"]
        P7["P7 · Pak Hendra<br/>Operator platform<br/>Administrator / Super Admin"]
    end

    P4 -->|"registrasi"| P1
    P1 -->|"butuh konten lanjutan"| P2
    P2 -->|"butuh latihan produksi"| P3

    P5 -->|"submit konten"| P6
    P6 -->|"approve"| P7
    P7 -->|"publish"| P1
    P7 -->|"publish"| P2
    P7 -->|"publish"| P3
```

Urutan prioritas untuk MVP: **P1 → P2 → P5 → P6 → P7 → P4 → P3**. Alasan: P1 dan P2 adalah
pembelajar yang harus berhasil menyelesaikan jalur belajar; P5 dan P6 adalah prasyarat agar ada
konten; P7 adalah prasyarat agar konten dapat terbit; P4 (Guest) hanya butuh pengalaman katalog
yang benar; P3 bergantung pada fitur Speaking/Writing tingkat lanjut yang bukan prioritas MVP.

---

## 4. Persona Pembelajar

### P1 — Nadia, mahasiswa yang mengejar JLPT N4

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 19–22 tahun |
| **Pekerjaan** | Mahasiswa S1 semester 4, jurusan sastra/komunikasi; kerja paruh waktu akhir pekan |
| **Lokasi & konteks** | Bandung. Kos dengan Wi-Fi kampus yang tidak stabil di malam hari. Belajar di sela kuliah dan di angkutan. |
| **Perangkat utama** | Android kelas menengah (RAM 4–6 GB), Chrome mobile. Kadang laptop pinjaman untuk menulis. |
| **Bahasa** | Bahasa Indonesia sebagai bahasa utama; bahasa Inggris pasif (bisa membaca, tidak percaya diri berbicara). |
| **Tujuan belajar** | Lulus JLPT N4 dalam ~10 bulan untuk syarat beasiswa. |
| **Peran sistem** | Free Learner |

**Konteks & kebiasaan**

- Belajar dalam potongan 10–25 menit: pagi sebelum kuliah, malam sebelum tidur, saat menunggu.
- Sering berpindah perangkat: mulai di HP, lanjut di laptop saat mengerjakan tugas.
- Mencatat kosakata manual di buku; ingin tahu apakah catatannya sejalan dengan yang diuji.
- Sanggup membayar jika jelas nilainya, tetapi harus melihat bukti dulu; sangat sensitif pada
  langganan yang "ternyata tidak dipakai".

**Tujuan (goals)**

1. Tahu persis posisinya terhadap target JLPT N4 — bukan perasaan "kayaknya sudah lumayan".
2. Menemukan dan menutup kelemahan spesifik (mis. partikel, kanji tertentu) tanpa menebak.
3. Tidak kehilangan progres saat berpindah perangkat atau saat koneksi putus.
4. Memakai kosakata yang dipelajari sampai benar-benar melekat, bukan sekadar pernah melihatnya.

**Frustrasi (pain points)**

1. **Penjelasan tata bahasa berbahasa Inggris.** Ia bisa membaca, tapi butuh tiga kali lebih lama
   untuk memahami satu pola. Beban kognitifnya berlipat: bahasa target + meta-bahasa.
2. **Aplikasi yang menyembunyikan progres.** Ia sering menyelesaikan latihan tapi tidak tahu apakah
   itu menutup celah atau hanya mengulang yang sudah bisa.
3. **Kosakata hilang setelah beberapa hari.** Tidak ada mekanisme pengulangan; ia lupa tanpa sadar.
4. **Terkunci di satu perangkat.** Progres yang tidak tersinkron membuatnya mengulang dari awal.
5. **Halaman kosong tanpa penjelasan.** Lesson terkunci hanya menampilkan ikon gembok tanpa
   memberi tahu apa yang harus diselesaikan.
6. **Data terpakai habis oleh audio.** Audio yang diunduh otomatis memakan kuota; ia ingin tahu
   ukuran sebelum mengunduh.

**Skenario penggunaan khas**

> Pukul 21.30, di kos, Wi-Fi lambat. Nadia membuka aplikasi di HP. Ia ingin melanjutkan lesson
> "Partikel は vs が" yang kemarin tersisa 4 soal. Aplikasi menampilkan ringkasan: 6 soal selesai,
> 4 tersisa. Ia menyelesaikan 4 soal itu, mendapat penjelasan untuk 2 soal yang salah, dan
> melihat progres unit naik dari 60% ke 80%. Ada 12 kartu review jatuh tempo; ia menyelesaikan 12
> kartu dalam 6 menit. Ia menutup aplikasi karena ingin tidur, dan besok pagi ringkasan harian
> menyebutkan 12 kartu dijadwalkan ulang.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Penjelasan tata bahasa Bahasa Indonesia | FR-VOCAB-04, FR-EXER-04, FR-CMS-07 | Wajib |
| Resume sesi lesson di tengah jalan | FR-LESSON-06 | Wajib |
| Progres per keterampilan & per unit | FR-PROG-02, FR-PROG-04 | Wajib |
| Review SRS dengan kuota harian yang wajar | FR-SRS-01..03 | Wajib |
| Sinkronisasi lintas perangkat | FR-PROG-03 | Wajib |
| Katalog filter level + prasyarat jelas | FR-COURSE-02, FR-COURSE-06 | Tinggi |
| Indikator ukuran unduhan audio | FR-OFFLINE-01 | Tinggi (Phase 8) |
| Latihan mendengar dengan transkrip setelah menjawab | FR-MEDIA-05, FR-EXER-01 | Tinggi |
| Latihan Speaking dengan penilaian | FR-EXER-06 (terpandu, **bukan** skor AI) | Rendah — ekspektasi harus dikelola |

**Kriteria keberhasilan persona**

- Dalam 10 bulan, ia dapat menunjukkan daftar kosakata yang dikuasai (lulus review berulang) dan
  skor latihan per keterampilan yang naik — bukan hanya "sudah 300 hari belajar".
- Ia tidak pernah kehilangan progres karena berpindah perangkat atau koneksi terputus.
- Ia dapat menjelaskan **mengapa** sebuah jawaban salah setelah membaca penjelasan.

**Asumsi yang bisa salah**

| Asumsi | Bila salah |
| --- | --- |
| Ia lebih butuh JLPT-aligned daripada kurikulum naratif. | Tambahkan pemetaan framework eksternal per lesson (bukan hanya per course). |
| 10–25 menit adalah panjang sesi yang tepat. | Ukur penyelesaian lesson; bila rendah, pecah lesson menjadi 8–10 soal. |
| Bahasa Indonesia wajib untuk penjelasan. | Bila ia justru mencari penjelasan Inggris (karena materi ujian berbahasa Inggris), sediakan opsi, jangan hapus yang Indonesia. |

---

### P2 — Bagas, pekerja muda dengan 15 menit sehari

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 23–29 tahun |
| **Pekerjaan** | Staf operasional di perusahaan logistik; jam kerja panjang, sering lembur |
| **Lokasi & konteks** | Bekasi, commuter ke Jakarta. Belajar di KRL (sinyal tidak stabil) dan sebelum tidur. |
| **Perangkat utama** | Android (RAM 6–8 GB). Laptop kantor dipakai untuk pekerjaan, tidak untuk belajar. |
| **Bahasa** | Bahasa Indonesia; bahasa Inggris cukup untuk pekerjaan tertulis. |
| **Tujuan belajar** | Bisa berkomunikasi dasar dalam Mandarin untuk menangani vendor, dalam 6–8 bulan. |
| **Peran sistem** | Free Learner → Premium Learner (setelah melihat nilai) |

**Konteks & kebiasaan**

- Waktu belajar sangat terpotong: 10–15 menit, sering terhenti di tengah karena harus turun dari
  KRL atau menerima pesan kerja.
- Sangat bergantung pada pengingat — bukan karena malas, tetapi karena hari kerjanya padat.
- Pernah mencoba beberapa aplikasi dan berhenti pada hari ke-4 sampai ke-9 karena tidak ada target
  yang jelas.
- Tidak sabar dengan onboarding panjang; ingin langsung mencoba sebelum membuat akun.

**Tujuan (goals)**

1. Membentuk kebiasaan yang bertahan meski jadwal berubah-ubah.
2. Punya target harian kecil yang jelas ("hari ini 20 XP") dan tahu kapan tercapai.
3. Bisa menyelesaikan sesi dalam keadaan terpotong tanpa kehilangan apa yang sudah dikerjakan.
4. Melihat bukti bahwa investasi waktunya menghasilkan kemampuan, sebelum diminta membayar.

**Frustrasi (pain points)**

1. **Kehilangan progres saat sesi terpotong.** Menutup aplikasi di tengah lesson lalu harus
   mengulang dari awal.
2. **Streak yang terasa menghukum.** Kehilangan streak 20 hari karena satu hari lembur membuatnya
   berhenti sama sekali ("sudah rusak, percuma").
3. **Onboarding bertele-tele.** Daftar akun, verifikasi, pilih tujuan, pilih level, pilih jadwal —
   sebelum satu lesson pun dicoba.
4. **Tidak ada penanda "selesai hari ini".** Ia tidak tahu apakah usahanya hari itu sudah cukup.
5. **Pengingat tanpa konteks.** Notifikasi "Ayo belajar!" tanpa menyebut apa yang harus dikerjakan.

**Skenario penggunaan khas**

> Pukul 07.10 di KRL. Sinyal putus-putus. Bagas membuka aplikasi, melihat "20 XP dari target 20 —
> tercapai", lalu mulai lesson 8 soal. Di soal ke-5 ia menerima telepon; aplikasi menutup sesi dan
> menyimpan 4 jawaban. Pukul 21.00 ia membuka lagi: aplikasi menawarkan "Lanjutkan: 4 soal tersisa".
> Ia menyelesaikan 4 soal, mendapat 12 XP, dan hari itu XP-nya 32. Streak bertambah menjadi 6 hari.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Resume sesi setelah aplikasi tertutup | FR-LESSON-06 | Kritis |
| Target harian yang terlihat jelas | FR-GAME-05, FR-AUTH-08 | Wajib |
| Toleransi streak (tidak reset karena 1 hari) | Aturan bisnis PRD §8.2 | Wajib |
| Onboarding singkat with immediate value | FR-LESSON-08 (lesson demo untuk Guest) | Wajib |
| XP & streak muncul setelah reload | FR-PROG-03, AC-LEARN-01 | Wajib |
| Notifikasi berkonteks (mis. "12 kartu review menunggu") | FR-NOTIF-02 | Tinggi |
| Mode offline / koneksi tidak stabil | FR-OFFLINE-01..03 | Tinggi (Phase 8) |
| Latihan yang dapat diselesaikan < 10 menit | FR-LESSON-02 (6–12 exercise) | Wajib |

**Kriteria keberhasilan persona**

- Menyelesaikan minimal 1 lesson pada 10 dari 14 hari pertama setelah registrasi (ia tidak harus
  sempurna; cukup konsisten).
- Setelah 30 hari, ia dapat menyebut minimal 3 frasa Mandarin yang ia gunakan di luar aplikasi.
- Ia tidak pernah mengeluh (dalam umpan balik) tentang "harus mengulang dari awal".

**Asumsi yang bisa salah**

| Asumsi | Bila salah |
| --- | --- |
| Toleransi streak 2 hari cukup mempertahankannya. | Bila tetap berhenti setelah gagal 2 hari, evaluasi streak freeze — tetapi butuh ADR karena menambah konsumsi XP. |
| Ia mau memperpanjang sesi menjadi 15–20 menit seiring waktu. | Bila tidak, desain konten harus tetap dalam unit 8 soal dan jangan menaikkan panjang lesson. |
| Ia bersedia membayar setelah melihat nilai. | Bila tidak, jangan desain produk bergantung pada konversi; pastikan versi gratis utuh dan berguna. |

---

### P3 — Sari, profesional yang butuh berbicara, bukan sekadar mengerti

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 29–35 tahun |
| **Pekerjaan** | Account manager di agensi; klien berbahasa Inggris; sedang menyiapkan relokasi ke kantor regional |
| **Lokasi & konteks** | Jakarta Selatan. Belajar di sela meeting, di kafe, dan di pesawat. |
| **Perangkat utama** | Laptop (web) untuk sesi panjang; iPhone untuk latihan singkat. |
| **Bahasa** | Bahasa Indonesia; bahasa Inggris lancar menulis, ragu saat berbicara (artikulasi & kelancaran). |
| **Tujuan belajar** | Berbicara dengan percaya diri dalam presentasi klien dan pertemuan tim regional. |
| **Peran sistem** | Premium Learner |

**Konteks & kebiasaan**

- Sudah "mengerti" secara pasif; masalahnya adalah produksi lisan di bawah tekanan.
- Malu berlatih dengan manusia; lebih memilih latihan privat yang bisa diulang.
- Waktu belajar tidak konsisten — bisa 45 menit sekali duduk, lalu 2 hari tanpa belajar.
- Sangat menghargai umpan balik spesifik: "kelancaran", "kosakata", "struktur kalimat", bukan
  "skor kamu 78".

**Tujuan (goals)**

1. Berlatih produksi lisan secara privat tanpa takut dinilai orang.
2. Mendapat umpan balik yang dapat ditindaklanjuti (apa yang harus diubah), bukan angka tanpa arti.
3. Menyiapkan kosakata dan frasa khusus konteks kerjanya.
4. Tetap bisa belajar saat perjalanan dinas.

**Frustrasi (pain points)**

1. **Umpan balik yang tidak jujur/tidak jelas.** Skor tinggi tanpa penjelasan membuatnya tidak
   percaya pada aplikasi; skor rendah tanpa bimbingan membuatnya berhenti.
2. **Latihan yang tidak menyerupai situasi nyata.** Menyusun kalimat tertulis tidak melatih
   tekanan waktu saat berbicara.
3. **Onboarding yang menganggapnya pemula.** Ia tidak butuh belajar alfabet; ia butuh menutup celah
   spesifik.
4. **iOS diabaikan.** Ia memakai iPhone; bila hanya ada web yang buruk di mobile, ia meninggalkan.
5. **Latihan Speaking yang mengharuskan partner.** Butuh manusia = jadwal = tidak fleksibel.

**Skenario penggunaan khas**

> Selasa malam, di apartemen. Sari membuka web di laptop, memilih unit "Presentasi & Argumen".
> Ia merekam dirinya menjelaskan satu grafik selama 60 detik. Aplikasi memutar ulang rekamannya,
> menampilkan model audio pembanding, dan menampilkan checklist pelafalan. Ia menandai dua frasa
> yang membuatnya tersendat, menyimpannya sebagai kartu review. Ia tidak mendapat skor pelafalan —
> aplikasi menjelaskan bahwa penilaian pelafalan otomatis belum tersedia, dan menawarkan latihan
> terpandu.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Rekaman suara + putar ulang + model audio | FR-EXER-06, FR-MEDIA-01 | Wajib |
| Penjelasan keterbatasan (tanpa skor palsu) | Prinsip P-9, PRD §6.4 | Wajib |
| Checklist pelafalan mandiri | FR-EXER-06 | Tinggi |
| Umpan balik rule-based yang jelas (jumlah kata, cakupan) | FR-EXER-06 | Tinggi |
| Tag kosakata konteks kerja (bukan hanya tema umum) | FR-VOCAB-01, FR-VOCAB-03 | Sedang |
| Web yang layak dipakai di iPhone | NFR-COMPAT-01, NFR-COMPAT-02 | Tinggi |
| Latihan bertimer / tekanan waktu | FR-LESSON-09 (acak / timer) | Sedang |
| Akses konten premium | FR-PREM-01 | Wajib |

**Kriteria keberhasilan persona**

- Setelah 6 minggu, ia dapat merekam 60 detik penjelasan topik kerja tanpa berhenti lebih dari 2
  kali, dan ia menilai sendiri rekaman itu membaik (dibanding rekaman awalnya).
- Ia tidak pernah melihat skor yang tidak dijelaskan asal-usulnya.
- Ia dapat menyelesaikan satu sesi latihan Speaking dalam ≤ 10 menit termasuk persiapan.

**Asumsi yang bisa salah**

| Asumsi | Bila salah |
| --- | --- |
| Latihan terpandu (tanpa skor) cukup memuaskan. | Bila ia menuntut skor otomatis dan kita belum bisa menyediakannya secara akurat, jangan memaksakan model yang belum tervalidasi — tawarkan transkrip + checklist yang lebih kaya. |
| Ia akan memakai web di iPhone. | Bila tingkat pemakaian web-mobile buruk, prioritaskan iOS lebih awal (butuh ADR + runner macOS). |
| Konten konteks kerja bisa dibuat tim konten. | Bila tidak, sediakan mekanisme pengguna menyimpan frasa sendiri — tetapi harus ditandai sebagai catatan pribadi, bukan konten kurikulum. |

---

### P4 — Rizky, pengunjung yang belum yakin

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 17–26 tahun |
| **Pekerjaan** | Pelajar SMA kelas akhir atau mahasiswa baru; belum punya anggaran langganan |
| **Lokasi & konteks** | Surabaya. Menemukan tautan dari media sosial atau mesin pencari. |
| **Perangkat utama** | Android, koneksi seluler. |
| **Tujuan kunjungan** | Menilai apakah aplikasi ini layak dicoba sebelum membuat akun. |
| **Peran sistem** | Guest |

**Tujuan (goals)**

1. Mengetahui bahasa apa saja yang tersedia **dan seberapa jauh materinya** dalam < 60 detik.
2. Mencoba satu latihan nyata tanpa mendaftar.
3. Memahami apa yang didapat gratis dan apa yang berbayar, tanpa membaca halaman panjang.

**Frustrasi (pain points)**

1. Landing page yang menampilkan jargon ("metode revolusioner") tanpa contoh soal.
2. Harus mendaftar untuk melihat apakah materinya cocok.
3. Katalog yang menampilkan 20 bahasa tetapi hanya 3 yang punya isi.
4. Tombol yang terlihat aktif tetapi meminta login ketika ditekan — tanpa penjelasan sebelumnya.

**Skenario penggunaan khas**

> Rizky membuka tautan. Halaman menampilkan 5 bahasa dengan jumlah lesson nyata ("Bahasa Jepang A1
> · 8 unit · 96 lesson"). Ia menekan "Coba satu latihan" dan mengerjakan 3 soal tanpa akun. Setelah
> soal ke-3, muncul ajakan: "Simpan progresmu — butuh akun". Ia mendaftar karena sudah merasakan
> materinya.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Katalog publik hanya bahasa dengan konten published | FR-LANG-01, FR-COURSE-02 | Wajib |
| Jumlah lesson yang nyata, bukan klaim | FR-COURSE-02 | Wajib |
| Lesson demo tanpa akun | FR-LESSON-08 | Wajib |
| Tombol yang jujur (bukan mati) | Prinsip P-9, `AGENTS.md` §2 | Wajib |
| Penanda jelas apa yang gratis/premium | FR-PREM-01, FR-COURSE-04 | Tinggi |
| Halaman cepat di koneksi seluler | NFR-PERF-03, NFR-PERF-05 | Wajib |

**Kriteria keberhasilan persona**

- Ia dapat menjawab "bahasa apa yang tersedia dan sejauh apa" tanpa login.
- Ia menyelesaikan minimal 1 latihan demo sebelum meninggalkan halaman.
- Ia mendaftar **hanya setelah** mencoba, bukan sebagai syarat mencoba.

**Asumsi yang bisa salah**

| Asumsi | Bila salah |
| --- | --- |
| Demo 3 soal cukup meyakinkan. | Bila konversi rendah, uji demo yang lebih panjang (satu lesson penuh) — tetapi jangan mengunci katalog di balik login. |
| Ia tidak perlu tahu detail kurikulum. | Bila ia justru mencari daftar topik, tambahkan silabus yang dapat dibaca Guest. |

---

## 5. Persona Internal

### P5 — Dewi, penulis materi yang butuh kejelasan aturan

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 26–34 tahun |
| **Pekerjaan** | Penulis konten (lulusan sastra/bahasa asing), paruh waktu, menulis sambil mengajar |
| **Lokasi & konteks** | Yogyakarta. Bekerja dari laptop, kadang malam hari. |
| **Perangkat utama** | Laptop, Chrome. Layar 1366×768. |
| **Keahlian bahasa** | Menguasai bahasa target pada level yang ditulis; bahasa Indonesia sebagai bahasa pengantar penjelasan. |
| **Peran sistem** | Content Editor |

**Tujuan (goals)**

1. Menulis satu lesson utuh (6–12 exercise + penjelasan) tanpa harus menghafal aturan validasi.
2. Tahu **sebelum** submit apakah kontennya memenuhi syarat, bukan setelah ditolak.
3. Mendapat catatan penolakan yang spesifik per field, bukan "mohon diperbaiki".
4. Dapat memakai ulang kosakata/media yang sudah ada tanpa membuat duplikat.

**Frustrasi (pain points)**

1. **Validasi baru terasa saat publish.** Menulis 2 jam, ditolak karena satu gambar tanpa alt text.
2. **Form panjang tanpa penyimpanan otomatis.** Kehilangan draft karena sesi kedaluwarsa.
3. **Tidak tahu apa yang dinilai Reviewer.** Kriteria kualitas tidak tertulis sehingga penolakan
   terasa subjektif.
4. **Editor teks yang tidak mendukung format yang dibutuhkan.** Butuh bold/italic untuk
   menekankan pola, tetapi malah menerima HTML mentah.
5. **Duplikasi kosakata.** Tidak ada pencarian sehingga ia menulis entri yang sudah ada.

**Skenario penggunaan khas**

> Dewi menulis lesson "Pola て-form untuk permintaan". Ia mengisi 8 exercise, menautkan 6 kosakata
> yang sudah ada dari pustaka, mengunggah 2 audio, dan menulis penjelasan dalam Bahasa Indonesia.
> Panel validasi di sisi kanan menampilkan: 8/8 exercise punya kunci, 2/2 audio punya transkrip,
> 6/6 kosakata punya romanisasi, 0 pelanggaran. Ia submit ke `in_review`. Besoknya ia menerima
> catatan dari Arif: satu contoh kalimat memakai bentuk yang belum diajarkan di unit sebelumnya.
> Ia memperbaiki dan submit ulang.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Validasi live saat menulis, bukan saat publish | FR-CMS-07 | Kritis |
| Simpan draft otomatis | FR-CMS-02 (draft mutable) | Kritis |
| Catatan penolakan per field, wajib ≥ 10 karakter | FR-CMS-04 | Wajib |
| Pustaka kosakata/grammar yang dapat dipakai ulang | FR-VOCAB-01, FR-VOCAB-05 | Tinggi |
| Unggah media dengan validasi jelas (tipe, ukuran) | FR-CMS-09, FR-MEDIA-03 | Wajib |
| Format teks terbatas yang aman | FR-EXER-04 | Wajib |
| Checklist peninjauan yang tertulis | FR-CMS-11 | Tinggi |

**Kriteria keberhasilan persona**

- Rata-rata < 1 siklus penolakan per lesson setelah 10 lesson pertama (bukan 3–4 siklus).
- Ia tidak pernah kehilangan draft karena kedaluwarsa sesi.
- Waktu menulis satu lesson turun setelah ia menguasai panel validasi.

**Batasan peran yang harus ia terima (dan pahami)**

- Ia **tidak dapat** mempublikasikan kontennya sendiri — bukan karena tidak dipercaya, tetapi karena
  kontrol kualitas. UI harus menjelaskan ini, bukan hanya menonaktifkan tombol.
- Ia **tidak dapat** menyetujui konten yang ia submit (four-eyes), bahkan bila ia juga memegang
  peran Reviewer.

---

### P6 — Arif, peninjau yang menjaga kualitas dan konsistensi

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 30–40 tahun |
| **Pekerjaan** | Dosen bahasa / penerjemah lepas; meninjau kualitas materi |
| **Lokasi & konteks** | Semarang. Meninjau 2–3 kali seminggu, sesi 60–90 menit. |
| **Perangkat utama** | Laptop, layar besar. Sering membuka dua jendela (konten + referensi). |
| **Peran sistem** | Content Reviewer (kadang juga Editor untuk unit lain) |

**Tujuan (goals)**

1. Meninjau dengan cepat dan konsisten: melihat perbedaan versi, bukan membaca ulang semuanya.
2. Mencatat temuan per lokasi (exercise mana, field mana) agar penulis dapat memperbaiki langsung.
3. Menjaga konsistensi istilah, romanisasi, dan tingkat kesulitan antar unit.
4. Tidak terjebak meninjau konten yang belum lengkap.

**Frustrasi (pain points)**

1. **Tidak ada diff.** Ia harus membaca ulang seluruh lesson untuk menemukan perubahan.
2. **Konten masuk ke antrean sebelum lengkap**, membuang waktunya.
3. **Antrean tanpa prioritas.** Tidak tahu mana yang harus ditinjau lebih dulu.
4. **Catatan penolakan yang tidak tersimpan per field.** Ia menulis di dokumen terpisah, lalu
   kehilangan konteks.
5. **Tekanan untuk cepat menyetujui.** Bila proses lambat dianggap penghambat, ia cenderung
   meloloskan yang belum layak.

**Skenario penggunaan khas**

> Arif membuka antrean review: 6 konten menunggu, diurutkan berdasarkan waktu tunggu. Ia membuka
> satu lesson, melihat panel validasi (lengkap), membaca 8 exercise, menemukan satu terjemahan yang
> kurang tepat dan satu romanisasi yang tidak konsisten. Ia menolak dengan dua catatan pada exercise
> 3 dan 6. Lesson kembali ke Editor. Tiga hari kemudian versi barunya masuk lagi; ia melihat diff
> dua exercise itu saja, lalu menyetujui.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Antrean review dengan urutan & filter | FR-CMS-01, FR-ADMIN-04 | Wajib |
| Riwayat versi & kemampuan melihat perubahan | FR-CMS-03 | Tinggi |
| Catatan per field/posisi + wajib isi | FR-CMS-04 | Wajib |
| Panel validasi kelengkapan sebelum antrean | FR-CMS-07 | Wajib |
| Checklist peninjauan (akurasi, ejaan, romanisasi, konsistensi) | FR-CMS-11 | Tinggi |
| Larangan self-approve yang jelas di UI | FR-CMS-05 | Wajib |

**Kriteria keberhasilan persona**

- Median waktu dari `in_review` ke keputusan < 3 hari kerja.
- Tingkat penolakan yang kemudian disetujui tanpa perubahan (indikasi review terlalu ketat) < 10%.
- Konten yang lolos review lalu dilaporkan pengguna sebagai salah < 2% dari total publish.

**Batasan peran**

- Ia **tidak dapat** mempublikasikan. Persetujuan ≠ penerbitan. Ini memisahkan penilaian kualitas
  dari keputusan operasional.
- Ia **tidak dapat** menyetujui konten yang ia tulis sendiri.

---

### P7 — Pak Hendra, operator yang harus bisa tidur tenang

| Atribut | Detail |
| --- | --- |
| **Usia (rentang perencanaan)** | 35–45 tahun |
| **Pekerjaan** | Pemilik/operator platform; bukan penulis konten; mengerti sistem secukupnya |
| **Lokasi & konteks** | Jakarta. Mengakses admin dari desktop, pagi dan malam. |
| **Perangkat utama** | Laptop, desktop browser. |
| **Peran sistem** | Administrator; satu orang lain memegang Super Administrator |

**Tujuan (goals)**

1. Menerbitkan konten yang sudah disetujui tanpa risiko salah terbit.
2. Mengetahui apa yang terjadi di platform: siapa melakukan apa, kapan.
3. Menarik konten bermasalah dengan cepat **tanpa** menghancurkan progres pengguna.
4. Mengelola akses tim (menambah/mencabut peran) tanpa mengubah data.
5. Menyalakan/mematikan fitur berisiko (leaderboard, push) tanpa deploy.

**Frustrasi (pain points)**

1. **Aksi ireversibel tanpa peringatan.** Tombol hapus yang langsung mengeksekusi.
2. **Tidak ada jejak.** Ketika konten bermasalah terbit, tidak jelas siapa yang menyetujui.
3. **Menarik konten menghapus progres pengguna.** Pengguna yang sudah menyelesaikan lesson menjadi
   error saat membuka riwayatnya.
4. **Peran yang tidak dapat dikelola sendiri.** Harus minta bantuan developer untuk mengubah akses.
5. **Dashboard yang menampilkan angka tanpa definisi.** Ia tidak bisa memutuskan berdasarkan angka
   yang tidak jelas asalnya.

**Skenario penggunaan khas**

> Pagi hari. Hendra membuka dashboard: 4 konten `approved` menunggu publikasi, 7 konten
> `in_review`, dan 1 job email gagal. Ia mempublikasikan 4 konten (masing-masing menghasilkan
> revisi baru). Ia menerima laporan bahwa satu lesson berisi terjemahan keliru; ia mengarsipkan
> lesson itu. Pengguna yang sudah menyelesaikannya tetap melihat riwayat dengan penanda "lesson ini
> telah diarsipkan". Ia mencatat alasan di audit log.

**Kebutuhan fitur (dipetakan ke PRD)**

| Kebutuhan | Requirement terkait | Prioritas untuk persona |
| --- | --- | --- |
| Publish/arsip dengan konfirmasi & alasan | FR-CMS-06, FR-CMS-08 | Wajib |
| Audit log yang dapat difilter & append-only | FR-ADMIN-05, FR-CMS-10 | Kritis |
| Arsip tidak menghapus progres | FR-CMS-08, AC-CMS-06 | Kritis |
| Kelola peran tanpa menyentuh data | FR-ADMIN-02 | Wajib |
| Feature flag | FR-ADMIN-03 | Tinggi |
| Dashboard dengan definisi metrik | FR-ADMIN-04 | Tinggi |
| Health/status job latar | FR-NOTIF-04, FR-ADMIN-04 | Sedang |

**Kriteria keberhasilan persona**

- Ia dapat menjawab "siapa menyetujui dan mempublikasikan konten ini, kapan" dalam < 30 detik lewat
  audit log.
- Menarik konten tidak pernah menghasilkan error pada halaman pengguna yang sudah menyelesaikannya.
- Ia dapat menambah satu anggota tim dengan peran Reviewer tanpa bantuan developer.

**Batasan peran**

- Administrator **tidak dapat** mengubah peran Super Administrator atau menghapus audit log.
- Setiap aksi destruktif memerlukan konfirmasi eksplisit yang menyebutkan dampaknya.

---

## 6. Pemetaan Peran Sistem → Persona

| Peran sistem | Persona utama | Persona sekunder | Catatan desain |
| --- | --- | --- | --- |
| Guest | P4 | — | Harus mendapat nilai (demo) tanpa hambatan pendaftaran. |
| Free Learner | P1, P2 | P4 (setelah daftar) | Versi gratis harus utuh dan berguna, bukan teaser yang dilumpuhkan. |
| Premium Learner | P3 | P2 (setelah konversi) | Premium menambah akses, bukan menambah kemampuan dasar yang seharusnya gratis. |
| Content Editor | P5 | P6 | Editor tidak dapat publish; UI menjelaskan alasannya. |
| Content Reviewer | P6 | P7 | Reviewer tidak dapat publish; approval ≠ publication. |
| Administrator | P7 | — | Operasional harian; tidak menulis konten. |
| Super Administrator | P7 (satu orang) | — | Peran konfigurasi & darurat; setiap aksi tercatat. |

---

## 7. Konflik Antarpersona dan Cara Memutuskan

Persona yang berbeda menginginkan hal berbeda. Konflik berikut sudah diketahui dan keputusannya
ditetapkan di depan agar tidak diselesaikan lewat perdebatan ad-hoc.

| Konflik | Pihak | Keputusan produk | Alasan |
| --- | --- | --- | --- |
| Kecepatan terbit vs kualitas | P5 (ingin cepat) vs P6 (ingin teliti) | Validasi ditegakkan **sebelum** antrean; catatan per field | Mengurangi beban review tanpa melonggarkan standar. |
| "Cukup satu klik" vs konfirmasi | P7 (ingin cepat) vs risiko | Aksi destruktif/arsip butuh konfirmasi yang menyebut dampak | Kesalahan arsip berdampak pada pengguna, bukan hanya operator. |
| Gamifikasi kuat vs tidak menghukum | P2 (butuh dorongan) vs P5/P1 (tidak ingin main-main) | Gamifikasi ringan + toleransi streak | PRD §8.2 dan prinsip P-5. |
| Skor speaking vs kejujuran | P3 (ingin skor) vs P-1/P-9 | Latihan terpandu tanpa skor otomatis di MVP | Skor yang tidak akurat merusak kepercayaan permanen. |
| Kedalaman vs katalog | P1 (butuh konten lanjut) vs P4 (ingin lihat banyak pilihan) | Katalog hanya menampilkan bahasa dengan konten published | Katalog jujur lebih baik daripada katalog lebar tanpa isi. |
| iOS vs Android | P3 (iPhone) vs kapasitas tim | Android lebih dulu; iOS didefer | Konstrain build macOS (F-07); jangan klaim yang tidak dapat diverifikasi. |
| Data minim vs analitik | Privasi (NFR-PRIV) vs product analytics | Kumpulkan hanya event yang menggerakkan keputusan | Metrik yang tidak akan mengubah keputusan tidak dikumpulkan. |

---

## 8. Anti-Persona

Kelompok berikut **bukan** target. Menambahkan mereka ke ruang lingkup berarti mengubah model
produk, bukan menambah fitur.

| Anti-persona | Mengapa bukan target | Yang akan rusak bila dipaksa |
| --- | --- | --- |
| **Institusi/sekolah yang butuh multi-tenant** | Butuh isolasi data, admin per tenant, penagihan institusi. | Skema otorisasi dan model data harus dirancang ulang — bukan tambahan kecil. |
| **Anak di bawah 13 tahun** | Implikasi privasi dan kepatuhan khusus anak. | Kebutuhan consent orang tua, moderasi, dan desain yang berbeda total. |
| **Pembelajar yang mencari sertifikat resmi** | Kita tidak berwenang menerbitkan sertifikasi. | Klaim yang tidak dapat dipertanggungjawabkan secara hukum dan akademik. |
| **Pengguna yang ingin percakapan bebas dengan AI** | Bukan model produk kita saat ini. | Biaya, moderasi, dan kualitas jawaban belum dapat dijamin. |
| **Penerjemah profesional yang butuh alat bantu terjemahan** | Kebutuhan berbeda (gaya, istilah, kecepatan). | Fokus produk terpecah; tidak ada sinergi dengan kurikulum. |
| **Pengguna yang ingin fitur sosial (feed, chat)** | Moderasi belum ada kapasitasnya. | Beban moderasi, risiko privasi, dan gangguan pada alur belajar. |

---

## 9. Cara Memvalidasi Persona

Persona ini harus diuji, bukan dipercaya. Rencana validasi minimum sebelum dan sesudah MVP:

| Tahap | Aktivitas | Bukti yang dikumpulkan | Keputusan yang dipengaruhi |
| --- | --- | --- | --- |
| Sebelum Phase 4 | 5 wawancara singkat (20–30 menit) dengan calon pengguna segmen P1/P2. | Kutipan verbatim tentang kegagalan aplikasi sebelumnya; panjang sesi nyata. | Panjang lesson, onboarding, prioritas penjelasan Indonesia. |
| Sebelum Phase 6 | Uji kegunaan moderat (5 peserta) pada prototipe alur lesson. | Titik kebingungan, waktu sampai lesson pertama selesai. | Susunan layar, copy tombol, empty state. |
| Setelah MVP rilis terbatas | Analitik produk + 3 wawancara retrospektif. | Retensi D7, penyelesaian lesson, alasan berhenti. | Ambang metrik §9.2 PRD, keputusan fitur berikutnya. |
| Setelah 8 minggu | Wawancara P5/P6 (internal). | Siklus penolakan per lesson, waktu tunggu review. | Alat bantu editorial (diff, checklist). |

Aturan validasi:

1. **Jangan mengubah persona tanpa bukti.** Perubahan harus menyebut sumber bukti (catatan
   wawancara, data analitik) dan tanggal.
2. **Catatan wawancara tidak boleh memuat PII** yang tidak diperlukan; simpan ringkasan, bukan
   rekaman mentah tanpa izin.
3. **Persona yang tidak pernah dipakai dalam keputusan selama satu fase** harus dihapus atau
   digabung. Persona adalah alat, bukan dokumentasi hiasan.

---

## 10. Acceptance Criteria (Dokumen Persona)

- **AC-PER-01** Minimal 7 persona terdokumentasi (P1–P7), masing-masing memuat: demografi
  perencanaan, tujuan, frustrasi, skenario penggunaan, kebutuhan fitur, dan kriteria keberhasilan.
- **AC-PER-02** Setiap kebutuhan fitur pada setiap persona dipetakan ke minimal satu ID requirement
  di [`product-requirements.md`](./product-requirements.md) §7; tidak ada kebutuhan yang tidak
  dapat dijejaki.
- **AC-PER-03** Setiap persona memiliki minimal satu bagian "Asumsi yang bisa salah" beserta
  konsekuensi bila asumsi tersebut keliru.
- **AC-PER-04** Seluruh 7 peran sistem terpetakan ke persona (§6), dan tidak ada peran tanpa
  persona.
- **AC-PER-05** Konflik antarpersona (§7) mencakup minimal 5 konflik nyata dengan keputusan dan
  alasannya.
- **AC-PER-06** Anti-persona (§8) mencantumkan minimal 5 kelompok beserta alasan dan kerusakan yang
  akan terjadi bila dipaksa masuk ruang lingkup.
- **AC-PER-07** Dokumen tidak memuat statistik pasar, ukuran segmen, atau klaim validasi riset yang
  belum dilakukan.
- **AC-PER-08** Setiap persona dapat dipakai untuk menulis minimal satu skenario uji di
  [`user-journeys.md`](./user-journeys.md); skenario tersebut menggunakan kondisi konkret (perangkat,
  durasi, gangguan), bukan deskripsi abstrak.

---

## 11. Referensi

Internal:

- [`../../AGENTS.md`](../../AGENTS.md) — peran, RBAC, larangan klaim palsu.
- [`product-requirements.md`](./product-requirements.md) — §5 peran & matriks izin, §7 requirement.
- [`product-vision.md`](./product-vision.md) — problem statement, prinsip desain P-1…P-10.
- [`user-journeys.md`](./user-journeys.md) — alur yang diturunkan dari persona ini.
- [`feature-scope.md`](./feature-scope.md) — prioritas fitur per fase.

Eksternal (rujukan metode, bukan sumber data):

- Alan Cooper, *About Face* — metode persona berbasis tujuan.
- Indi Young, *Mental Models* — pemetaan tujuan dan frustrasi.
- WCAG 2.2 — <https://www.w3.org/TR/WCAG22/>
- CEFR — <https://www.coe.int/en/web/common-european-framework-reference-languages>
