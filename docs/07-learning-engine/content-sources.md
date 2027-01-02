# Sumber Materi Pembelajaran

| Field | Nilai |
| --- | --- |
| Status | **Referensi terverifikasi** — dipakai untuk cek silang, belum ada impor massal |
| Terakhir diperbarui | 2027-01-02 |
| Dokumen terkait | [`database-design.md`](../03-database/database-design.md) · [`api-reference.md`](../04-backend/api-reference.md) · [`ADR-0010`](../adr/0010-illustrations-rtl-content.md) |
| Cakupan | Bahasa Jepang (`ja`), Korea (`ko`), Arab (`ar`) — 3 kursus, 11 pelajaran |

## 1. Tujuan

Dokumen ini mencatat sumber internet yang dipakai untuk menyusun dan memverifikasi
materi pemula Lingua, lisensi masing-masing sumber, dan bagaimana batas
penggunaannya. Tujuannya agar konten tidak dikarang mentah-mentah, tidak melanggar
lisensi, dan bisa diaudit ulang oleh penulis berikutnya.

**Prinsip yang dipakai:** semua teks pelajaran, kosakata, contoh kalimat, dan
latihan di `fixtures/seed_dev.sql` ditulis ulang sebagai materi asli Lingua
berbahasa Indonesia. Sumber di bawah dipakai untuk **verifikasi ejaan, makna, dan
romanisasi**, bukan untuk menyalin paragraf atau dataset utuh. Tidak ada gambar,
audio, atau teks berlisensi ketat yang dibundel ke repository.

## 2. Sumber yang Diverifikasi

Diverifikasi pada **2027-01-02** dari host pengembangan. Halaman diambil dalam
bentuk mentah/teks untuk pengecekan; karena sifat wiki, isi halaman bisa berubah
setelah tanggal tersebut.

| Sumber | URL | Lisensi (terverifikasi) | Dipakai untuk |
| --- | --- | --- | --- |
| Wikivoyage — Korean phrasebook | <https://en.wikivoyage.org/wiki/Korean_phrasebook> | CC BY-SA 4.0 (halaman `Wikivoyage:Copyleft`, redirect dari `Wikivoyage:Copyrights`) | Cek sapaan (`annyeonghaseyo`, `gamsahamnida`), angka 1–5 (`hana`, `dul`, `set`, `net`, `daseot`), ungkapan maaf/berpamitan. |
| Wikivoyage — Arabic phrasebook | <https://en.wikivoyage.org/wiki/Arabic_phrasebook> | CC BY-SA 4.0 (kebijakan yang sama) | Cek variasi transliterasi MSA (`sabaH al-khair`, `masaa' al-khair`, `ma\`a as-salaamah`, `shukran`, `afwaan`, `min faDlak/fiDlik`), angka 1–5 (`waaHid`, `ithnaan`, `thalaatha`, `arba\`a`, `khamsa`). |
| Wikivoyage — Japanese phrasebook | <https://en.wikivoyage.org/wiki/Japanese_phrasebook> | CC BY-SA 4.0 (kebijakan yang sama) | Cek sapaan dasar (`Konnichiwa`, `Ohayo`, `arigatou`) dan angka yang sudah ada di seed. |
| Wikibooks — Korean | <https://en.wikibooks.org/wiki/Korean> | CC BY-SA 4.0 + GFDL (halaman `Wikibooks:Copyrights`) | Verifikasi pengantar Hangul dan urutan topik pemula Korea. |
| Wiktionary — Copyrights | <https://en.wiktionary.org/wiki/Wiktionary:Copyrights> | CC BY-SA 4.0 + GFDL | Referensi konvensi ejaan/romanisasi istilah dan bentuk standar. |
| Tatoeba — Terms of Use | <https://tatoeba.org/en/terms_of_use> | Kalimat teks: CC BY 2.0 FR (§6.2 halaman Terms of Use); audio punya ketentuan terpisah | Kandidat bank contoh kalimat untuk impor bertahap. **Belum diimpor.** |
| Tatoeba — ekspor per bahasa | <https://downloads.tatoeba.org/exports/per_language/kor/kor_sentences.tsv.bz2> | Mengikuti lisensi Tatoeba (CC BY 2.0 FR untuk teks) | Dicek ketersediaan unduhan (`HTTP 200`), belum diunduh/di-commit. |

### Catatan sumber lain

- **Language Transfer — free courses** (<https://www.languagetransfer.org/free-courses>) dan
  **OpenLearn FAQ** (<https://www.open.edu/openlearn/about-openlearn/frequently-asked-questions>)
  sempat dicari sebagai kandidat sumber audio/kursus, tetapi permintaan dari host
  pengembangan gagal/timeout. Keduanya **tidak** dipakai dan tidak diklaim sebagai
  sumber konten.
- **Wikimedia Incubator / Wiktionary entries** dapat dipakai nanti sebagai rujukan
  individual, tetapi belum diverifikasi sistematis untuk batch ini.

## 3. Batas Penggunaan dan Kepatuhan Lisensi

1. **Tidak ada penyalinan verbatim** paragraf Wikivoyage/Wikibooks/Wiktionary ke
   seed. Contoh kalimat pendek di seed adalah kalimat baru yang disusun untuk
   konteks pelajaran (mis. `أنا طالب.`, `저는 학생이에요.`).
2. Jika suatu saat ada impor teks/ data Tatoeba atau Wikimedia, kontributor wajib:
   - mencatat URL, revisi/tanggal ambil, dan lisensi di dokumen ini;
   - menyertakan atribusi yang diminta (CC BY-SA untuk Wikimedia, CC BY 2.0 FR
     untuk kalimat Tatoeba);
   - mempertimbangkan kewajiban share-alike CC BY-SA 4.0 untuk turunan teks
     Wikimedia sebelum mencampurnya dengan konten berlisensi lain.
3. Kunci ilustrasi (`illustration_key`) dan seluruh SVG di
   `apps/web/src/components/illustration.tsx` adalah karya orisinal proyek ini;
   tidak ada aset/hotlink eksternal yang dipakai.
4. Tidak ada klaim bahwa materi sudah diverifikasi oleh penutur asli bersertifikat.
   Ini materi pemula untuk dev/seed; review linguistik manusia tetap disarankan
   sebelum publikasi produksi.

## 4. Cakupan Konten yang Ditambahkan

| Bahasa | Kode | Arah | Kursus | Unit | Pelajaran | Kosakata baru (seed) |
| --- | --- | --- | --- | --- | --- | --- |
| Jepang | `ja` | `ltr` | Bahasa Jepang A1 | 2 | 3 (tetap) | 8 (sudah ada + backfill ilustrasi) |
| Korea | `ko` | `ltr` | Bahasa Korea A1 | 2 | 4 (3 baru) | 12 baru (total 14) |
| Arab | `ar` | `rtl` | Bahasa Arab A1 | 2 | 4 baru | 17 baru |

Rincian pelajaran baru:

- **Korea:** *Perkenalan Diri* (`저`, `이름`, `학생`), *Angka 1-5* (`하나`–`다섯`),
  *Terima Kasih & Permisi* (`미안합니다`, `괜찮아요`, `안녕히 가세요`, `안녕히 계세요`).
- **Arab:** *Salam* (`السلام عليكم`, `مرحبا`, `صباح الخير`, `مساء الخير`, `مع السلامة`),
  *Memperkenalkan Diri* (`أنا`, `اسمي`, `طالب`), *Angka 1-5*
  (`واحد`, `اثنان`, `ثلاثة`, `أربعة`, `خمسة`), *Ungkapan Sopan*
  (`شكرا`, `عفوا`, `من فضلك`, `آسف`).

Setiap pelajaran baru memiliki:

- blok `text` dengan `illustration_key`;
- blok `vocabulary_list` yang mereferensikan entri `vocabulary_entries` dan
  membawa `illustration_key` blok;
- 3 latihan (pilihan ganda, isian, serta `match_pairs`/`order_tokens` pada
  pelajaran tertentu);
- minimal satu `illustration_key` pada setiap entri kosakata.

## 5. Verifikasi Sumber (Hasil Pengecekan)

- Halaman lisensi Wikivoyage (`Wikivoyage:Copyleft`) menyatakan kontribusi tertulis
  berlisensi **CC BY-SA 4.0**; `Wikivoyage:Copyrights` mengarah ke halaman tersebut.
- `Wikibooks:Copyrights` dan `Wiktionary:Copyrights` menyatakan **CC BY-SA 4.0**
  (plus GFDL).
- Terms of Use Tatoeba §6.2 menyatakan kalimat teks memakai **CC BY 2.0 France**.
- Pengecekan istilah kunci pada halaman mentah Wikivoyage:
  - Korean phrasebook memuat `annyeonghaseyo`, `gamsahamnida`, `hana`, `dul`,
    `set`, `net`, `daseot`, `mianhae`/`joesonghamnida`, dan ucapan berpamitan.
  - Arabic phrasebook memuat `sabaH al-khair`, `masaa' al-khair`,
    `ma\`a as-salaamah`, `shukran`, `afwaan`, `min faDlak`/`min faDlik`, serta
    angka `waaHid`, `ithnaan`, `thalaatha`, `arba\`a`, `khamsa`.
  - Japanese phrasebook memuat `Konnichiwa`, `Ohayo`, `arigatou`.
- Perbedaan transliterasi (mis. `khamsah` vs `khamsa`, `sabah al-khair` vs
  `sabaH al-khair`) ditangani dengan `accepted_texts` di latihan isian agar
  pembelajar tidak dihukum karena variasi romanisasi yang lazim.

## 6. Kriteria Penerimaan Konten Baru

- [x] Setiap pelajaran baru punya minimal 1 blok teks dan 1 blok kosakata
      terstruktur dengan `entry_ids` yang valid.
- [x] Setiap kosakata baru punya `illustration_key` yang ada di katalog SVG.
- [x] Setiap pelajaran baru punya minimal 3 latihan dengan kunci jawaban hanya
      di server (`config`/`exercise_options.is_correct`).
- [x] Bahasa Arab ditandai `text_direction = 'rtl'` dan dirender dengan `dir`/`lang`.
- [x] Lisensi dan URL sumber tercatat; tidak ada aset eksternal yang di-hotlink.
- [ ] Review penutur asli sebelum publikasi produksi (di luar cakupan batch dev).

## 7. Referensi

- `fixtures/seed_dev.sql` — materi aktual yang dipakai dev/test.
- `migrations/0005_lesson_illustrations.sql` — kolom `illustration_key`.
- `apps/web/src/components/illustration.tsx` — katalog SVG orisinal.
- `docs/adr/0010-illustrations-rtl-content.md` — keputusan arsitektur terkait.
