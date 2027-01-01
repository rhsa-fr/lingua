# ADR-0001 — Rust-first Architecture

| Field | Nilai |
| --- | --- |
| **Status** | Accepted (sebagian digantikan ADR-0002) |
| **Date** | 2026-12-07 |
| **Deciders** | Lead / arsitek proyek |
| **Supersedes** | — |
| **Superseded by** | ADR-0002 untuk lapisan frontend web learner; backend, domain, dan lapisan lain tetap berlaku |

> **Catatan revisi 2027-01-01.** Keputusan pada §Decision 1 untuk *Web* digantikan
> oleh [ADR-0002 — Next.js Web Frontend](./0002-nextjs-web-frontend.md). Larangan
> React/Next pada §Alternatives Considered #3 tidak lagi berlaku untuk frontend web
> learner, tetapi tetap berlaku untuk backend/domain (Node.js bukan backend utama).

---

## Context

Lingua adalah platform pembelajaran bahasa asing (EdTech) dengan target: web publik,
web learner, admin dashboard, REST API, Android, dan iOS. Tidak ada kode aplikasi yang
ditulis saat keputusan ini diambil (lihat `docs/00-discovery/01-repository-audit.md` §14).

Keputusan yang harus diambil: **bahasa dan bentuk arsitektur** untuk seluruh sistem.

Tiga realitas yang mengikat:

1. **Tim kecil, satu produk.** Overhead koordinasi harus rendah.
2. **Empat target UI berbagi logika yang sama** — daftar course, aturan scoring, DTO,
   format tanggal. Menduplikasinya di empat bahasa berbeda adalah sumber divergensi
   yang pasti.
3. **Constraint environment nyata.** Host referensi adalah Windows 11 dengan toolchain
   MSVC rusak (F-01) dan linker MinGW yang gagal pada path berspasi (F-02). Ini
   memengaruhi *cara membangun*, bukan *apa yang dibangun*.

Kebutuhan non-fungsional yang relevan: correctness pada aturan bisnis (XP, streak,
scoring tidak boleh dapat dimanipulasi klien), keamanan memory, dan kemudahan
menjalankan satu binary di container.

---

## Decision

**Seluruh sistem ditulis dalam Rust**, dengan **modular monolith** sebagai bentuk
arsitektur, dan batas modul yang ditegakkan lewat crate serta arah dependency.

### 1. Satu bahasa untuk semua lapisan

| Lapisan | Teknologi |
| --- | --- |
| Server / API / SSR host | Rust + Axum 0.8.9 di atas Tokio 1.54 |
| Web & admin | Rust + Dioxus 0.7.10 (wasm, SSR + hydration) |
| Mobile | Rust + Dioxus 0.7.10 (Android; iOS deferred) |
| Query & migrasi | Rust + SQLx 0.9.1 |

### 2. Modular monolith, bukan microservices

Satu binary deploy. Batas modul diwujudkan sebagai crate Rust terpisah
(`crates/domain`, `crates/application`, `crates/infrastructure`, dan crate domain
spesifik), bukan sebagai service jaringan.

### 3. Arah dependency mengarah ke dalam

```text
apps/* ──► application ──► domain
   │            ▲
   └──► infrastructure ──┘
        (mengimplementasikan trait/port milik application)
```

Ditegakkan secara normatif:

- `crates/domain` **tidak boleh** bergantung pada `dioxus`, `axum`, `sqlx`, `tokio`,
  atau `reqwest`.
- `crates/application` mendeklarasikan **port** (trait) dan tidak pernah menyebut tipe
  konkret infrastruktur.
- `crates/infrastructure` mengimplementasikan port tersebut.
- Tidak boleh ada siklus dependency.

### 4. Constraint environment dicatat sebagai constraint, bukan desain

Keputusan **D-01** (toolchain `stable-x86_64-pc-windows-gnu`) dan **D-02** (linker
`rust-lld` via `.cargo/config.toml`) adalah mitigasi environment. Keduanya **tidak
boleh** mengubah keputusan arsitektur aplikasi. Build produksi berjalan di container
Linux yang tidak terpengaruh.

---

## Consequences

### Positif

- **Satu model tipe untuk seluruh sistem.** DTO di `api-contracts` dipakai server dan
  klien; perubahan field yang merusak terdeteksi saat kompilasi, bukan saat runtime
  di perangkat user.
- **Aturan bisnis ditulis sekali.** Logika scoring dan validasi tidak diduplikasi di
  server dan klien. Klien tidak memiliki salinan aturan yang bisa diyakini dirinya benar.
- **Test domain murni dan cepat.** Domain bebas framework dan I/O, sehingga invariant
  dapat diuji tanpa DB, tanpa browser, tanpa runtime async.
- **Satu binary untuk di-deploy.** Tidak ada orkestrasi multi-service, tidak ada
  service discovery, tidak ada saga untuk transaksi yang sebenarnya lokal.
- **Refactor lintas lapisan aman.** Mengganti nama field di domain memunculkan error
  kompilasi di semua tempat yang terdampak.
- **Keamanan memori tanpa GC.** Cocok untuk operasi yang menangani token dan hashing.

### Negatif

- **Kurva belajar Rust.** Kontributor baru membutuhkan waktu sebelum produktif;
  `async` Rust dan lifetime adalah sumber frustrasi awal.
- **Ekstensi ekosistem UI.** Dioxus belum sematang React/Flutter dalam hal komponen
  siap pakai dan artikel pemecahan masalah. Sebagian solusi harus ditulis sendiri.
- **Waktu kompilasi.** Workspace besar dengan empat target dapat memakan menit;
  iterasi terasa lebih lambat dibanding bahasa interpreted. Mitigasi: `cargo check`,
  `incremental = true`, dan target dir terpisah per platforom.
- **Ekosistem mobile Rust masih berkembang.** Plugin audio, secure storage, dan SQLite
  lokal belum sesempurna platform native. Ini risiko R-03 pada
  `technology-stack.md` §6.2 dan memerlukan POC sebelum komit fitur.
- **Talent pool lebih sempit** dibanding TypeScript/Flutter untuk perekrutan.

### Netral

- Microservices tetap dimungkinkan di masa depan. Karena batas modul sudah tegas,
  ekstraksi modul menjadi service adalah pekerjaan mekanis, bukan penulisan ulang —
  dan memerlukan ADR baru.

---

## Alternatives Considered

### 1. TypeScript fullstack (Next.js + Node)

**Ditolak.** Dilarang sebagai fondasi oleh `AGENTS.md` §2. Secara teknis, concurrency
dan tipe runtime-nya lebih lemah untuk aturan bisnis yang tidak boleh dimanipulasi,
dan model tipe TypeScript hilang saat runtime sehingga validasi harus diduplikasi.

### 2. Go backend + Flutter mobile

**Ditolak.** Flutter dilarang sebagai mobile utama. Selain itu, ini berarti dua bahasa
dan dua model tipe, sehingga DTO harus dipelihara di dua tempat — tepat masalah yang
ingin dihindari.

### 3. Rust backend + React/Next frontend

**Ditolak.** React dilarang sebagai fondasi. Mempertahankan dua bahasa juga menghapus
keuntungan utama keputusan ini: berbagi tipe dan aturan antara server dan klien.

### 4. Microservices sejak awal

**Ditolak.** Tidak ada kebutuhan skala diferensial (beban baca dan tulis tumbuh
bersama), transaksi lintas agregat bersifat nyata sehingga memerlukan saga jika
dipecah, dan tim kecil tidak mampu menanggung biaya observability terdistribusi.
Rinciannya di `system-architecture.md` §4.3.

### 5. Monolit tanpa batas crate (satu crate besar)

**Ditolak.** Lebih cepat dimulai, tetapi menghilangkan satu-satunya mekanisme yang
menegakkan batas: compiler. Tanpa crate terpisah, larangan "domain tidak boleh memakai
`sqlx`" hanya menjadi konvensi yang akan dilanggar dalam hitungan minggu.

### 6. Clean Architecture berlapis tanpa crate terpisah (modul saja)

**Ditolak dengan alasan sama.** Batas yang tidak ditegakkan mesin adalah batas yang
akan runtuh.

---

## References

**Internal**

- `AGENTS.md` §2 (constraint teknologi), §4 (struktur & arah dependency), §5 (konvensi)
- `docs/00-discovery/01-repository-audit.md` — F-01, F-02, F-09, D-01, D-02
- `docs/02-architecture/system-architecture.md` §3–§4
- `docs/02-architecture/folder-structure.md` §5
- `docs/02-architecture/technology-stack.md` §2, §6
- `docs/adr/0002-dioxus-framework.md`
- `docs/adr/0003-axum-backend.md`

**Eksternal**

- The Rust Programming Language: <https://doc.rust-lang.org/book/>
- Rust API Guidelines: <https://rust-lang.github.io/api-guidelines/>
- Eric Evans, *Domain-Driven Design* (2003)
- Vaughn Vernon, *Implementing Domain-Driven Design* (2013)
- Martin Fowler, *MonolithFirst*:
  <https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman, *Monolith to Microservices* (2019)
