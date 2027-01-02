# Indeks Keputusan Arsitektur — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/02-architecture/architecture-decisions.md` |
| Versi | 1.0 (Phase 1 — Documentation First) |
| Tanggal | 2026-12-07 (Asia/Jakarta) |
| Status | **Sebagian terimplementasi** — indeks historis; keputusan aktif ada di file ADR (`docs/adr/`) |
| Sifat | Indeks navigasi + ringkasan. **Sumber kebenaran tiap keputusan adalah file ADR-nya.** |

> **Cara membaca dokumen ini.** Dokumen ini adalah *peta*, bukan pengganti. Untuk setiap
> keputusan, file ADR memuat konteks lengkap, alternatif yang ditolak, dan konsekuensi.
> Bila ringkasan di sini bertentangan dengan file ADR, **file ADR yang menang** dan
> ringkasan ini harus diperbaiki.

---

## 1. Tujuan

1. Memberi satu halaman yang dapat dipindai untuk mengetahui **semua** keputusan
   arsitektur yang sudah diambil, statusnya, dan di mana detailnya berada.
2. Menjaga jejak dari temuan audit (F-01…F-10) dan keputusan audit (D-01…D-09) sampai
   ke ADR formal, sehingga tidak ada keputusan yang "hilang di antara dokumen".
3. Menetapkan proses kapan ADR baru wajib dibuat dan bagaimana ADR lama dipensiunkan.

**Ruang lingkup:** keputusan tingkat arsitektur dan teknologi yang mengikat.
Keputusan implementasi lokal (nama variabel, pilihan helper) tidak masuk di sini.
**Di luar ruang lingkup:** keputusan produk (ada di `docs/01-product/*`) dan detail
skema database (ada di `docs/03-database/*`).

---

## 2. Proses ADR

Aturan berikut mengikat seluruh kontributor (manusia maupun AI agent):

| Aturan | Detail |
| --- | --- |
| **Append-only** | ADR yang sudah *Accepted* **tidak dihapus** dan **tidak diedit** substansinya. |
| **Supersede, bukan hapus** | Bila keputusan berubah, tulis ADR baru dan tandai ADR lama `Superseded by ADR-XXXX`. |
| **Penomoran** | `NNNN-judul-kebab-case.md`, empat digit, berurutan, tanpa celah. |
| **Kapan wajib** | Perubahan yang mengubah batas modul, kontrak publik, pilihan teknologi terpin, model deployment, atau strategi keamanan. |
| **Kapan tidak perlu** | Refactor internal, perbaikan bug, penambahan endpoint yang mengikuti konvensi yang sudah ada. |
| **Status yang sah** | `Proposed` · `Accepted` · `Deprecated` · `Superseded by ADR-XXXX` · `Deferred` |
| **Tanggal** | Tanggal keputusan diambil, bukan tanggal file dibuat. |

### Format wajib ADR

Setiap ADR memuat, berurutan: **Status, Date, Context, Decision, Consequences (+/-),
Alternatives Considered, References**. Lihat `docs/adr/0001-rust-first-architecture.md`
sebagai contoh acuan.

---

## 3. Indeks ADR

### 3.1 ADR yang sudah ditulis pada fase ini

| ADR | Judul | Status | Ringkasan keputusan | File |
| --- | --- | --- | --- | --- |
| **0001** | Rust-first architecture | Accepted | Satu bahasa untuk server, web, admin, mobile. Modular monolith. Domain bebas framework. | [`../adr/0001-rust-first-architecture.md`](../adr/0001-rust-first-architecture.md) |
| **0002** | Dioxus framework (0.7.10) | Accepted | Pin `=0.7.10`. Menolak 0.8 alpha/beta. Android prioritas; iOS deferred ke CI macOS. | [`../adr/0002-dioxus-framework.md`](../adr/0002-dioxus-framework.md) |
| **0003** | Axum backend + satu proses SSR | Accepted | Satu binary: `dioxus::serve` + router Axum. REST `/api/v1` kontrak utama. Server Function bukan kontrak mobile. | [`../adr/0003-axum-backend.md`](../adr/0003-axum-backend.md) |
| **0008** | HeroUI v3, Motion, dan Visual Clay untuk web learner | Accepted | `@heroui/react` + `@heroui/styles` 3.2.9, Motion, NumberFlow, sonner, canvas-confetti, ilustrasi SVG lokal. Menggantikan rencana UI kit awal; web learner pindah ke Next.js (ADR-0002). | [`../adr/0008-heroui-web-ui-stack.md`](../adr/0008-heroui-web-ui-stack.md) |
| **0009** | Akun lengkap, review SM-2, dan tipe latihan baru | Accepted | Verifikasi/reset/ganti password + email adapter + rate limit PostgreSQL; profil/preferensi + batas hari lokal; review SM-2 + kuota harian; `match_pairs`/`order_tokens` dinilai server. | [`../adr/0009-account-review-exercises.md`](../adr/0009-account-review-exercises.md) |
| **0010** | Bahasa Arab RTL, kosakata terstruktur, dan ilustrasi pembelajaran | Accepted | Tambah bahasa Arab RTL + lengkapi 4 pelajaran Korea; `vocabulary_entries.illustration_key` (migration 0005); DTO memuat `vocabulary`, `illustration_key`, `language_code`, `text_direction`; ilustrasi SVG lokal, `SpeechSynthesis` di perangkat, animasi menghormati reduced-motion. | [`../adr/0010-illustrations-rtl-content.md`](../adr/0010-illustrations-rtl-content.md) |

### 3.2 ADR yang direncanakan (belum ditulis)

Tabel ini penting agar tidak ada yang mengira keputusan berikut sudah final. Statusnya
**belum ditulis**, bukan "disetujui".

| ADR | Judul rencana | Status | Catatan |
| --- | --- | --- | --- |
| 0004 | PostgreSQL 17 + SQLx 0.9.1 | ⬜ belum ditulis | Ditargetkan pada fase dokumentasi database. |
| 0005 | Strategi autentikasi | ⬜ belum ditulis | Cookie HttpOnly+CSRF untuk web; access+refresh token untuk mobile (D-07). |
| 0006 | Strategi offline mobile & penundaan iOS | ⬜ belum ditulis | Client mengirim event ber-`event_id` (idempotent), server authoritative; iOS deferred ke CI macOS (D-05). |

> **Catatan konsistensi.** `docs/README.md` §3 mencantumkan ADR-0004…0006 dengan status
> 🚧. Dokumen ini menyatakannya **belum ditulis** karena memang belum ada filenya.
> Perbedaan ini disengaja dan jujur: 🚧 berarti "sedang dikerjakan", sedangkan kondisi
> sebenarnya adalah "belum dimulai". `docs/README.md` akan diselaraskan oleh Lead.

---

## 4. Pemetaan Temuan Audit → Keputusan → ADR

Tabel ini memastikan setiap temuan audit punya tindak lanjut yang dapat dilacak.

| Temuan | Ringkasan | Keputusan | ADR | Konsekuensi arsitektur |
| --- | --- | --- | --- | --- |
| **F-01** | Toolchain MSVC rusak; `rustc.exe` hilang | D-01 | 0001 | Host memakai `stable-x86_64-pc-windows-gnu`. Tidak mengubah arsitektur aplikasi. |
| **F-02** | Linker MinGW gagal pada path berspasi | D-02 | 0001 | `.cargo/config.toml` memaksa `linker = "rust-lld"` untuk target windows-gnu. |
| **F-03** | `dx` (Dioxus CLI) belum terpasang | D-01 | 0002 | Versi `dx` wajib sama dengan library (`=0.7.10`). |
| **F-04** | Docker daemon tidak berjalan | D-06 | 0004 (rencana) | Dev butuh Docker Desktop atau WSL2 fallback. Tidak mengubah arsitektur aplikasi. |
| **F-05** | Tidak ada PostgreSQL/Redis native | D-06 | 0004 (rencana) | DB hanya lewat container. Integration test memakai `lingua_test`. |
| **F-06** | Target Rust hanya Windows-MSVC | D-05 | 0002 | Perlu `rustup target add` untuk empat target Android. |
| **F-07** | iOS tidak dapat dibangun di Windows | D-05 | 0002, 0006 (rencana) | iOS deferred; validasi di runner `macos-14`. |
| **F-08** | Tidak ada device/emulator Android | D-05 | 0002 | Smoke test mobile menunggu AVD/device. |
| **F-09** | Instalasi Rust profil `minimal` | D-01 | 0001 | QA memakai toolchain GNU yang punya `clippy`/`rustfmt`. |
| **F-10** | `winget` tidak berfungsi | D-06 | 0004 (rencana) | Tool sistem lewat installer/Docker/WSL, bukan winget. |

---

## 5. Keputusan Pendukung (D-01 … D-09)

Keputusan ini berasal dari `docs/00-discovery/01-repository-audit.md` §9. Di sini
dinyatakan ulang secara ringkas beserta konsekuensi arsitekturalnya, agar dapat
dirujuk tanpa membuka dokumen audit.

### D-01 — Host toolchain = `stable-x86_64-pc-windows-gnu`

| Aspek | Isi |
| --- | --- |
| **Alasan** | Satu-satunya toolchain lengkap; toolchain MSVC rusak dan VS Build Tools tidak ada (F-01, F-09). |
| **ADR** | 0001 |
| **Konsekuensi** | `rust-toolchain.toml` **tidak** mem-pin triple GNU, agar tetap portabel ke Linux/macOS CI. Pin dilakukan per-mesin lewat `rustup default`. |
| **Bukan keputusan aplikasi** | Ini murni constraint environment. Tidak boleh memengaruhi desain kode, dependency, atau deployment. |

### D-02 — Linker = `rust-lld`

| Aspek | Isi |
| --- | --- |
| **Alasan** | `ld.exe` MinGW memecah path `C:\Users\HYPE AMD\...` pada spasi (F-02). Terbukti bekerja. |
| **ADR** | 0001 |
| **Konsekuensi** | Blok `[target.x86_64-pc-windows-gnu] linker = "rust-lld"` di `.cargo/config.toml` **tidak boleh dihapus**. Berlaku hanya untuk target windows-gnu; runner Linux/macOS tidak terpengaruh. |

### D-03 — Dioxus SSR + Axum dalam satu proses, satu binary

| Aspek | Isi |
| --- | --- |
| **Alasan** | `dioxus::serve` mengembalikan `axum::Router` yang dapat dikustomisasi; menyatukan cookie, session, CORS, observability. |
| **ADR** | 0003 |
| **Konsekuensi** | Satu container, satu healthcheck, satu trace. Route `/api/v1` ditambahkan ke router Dioxus sebelum `serve`. |

### D-04 — REST `/api/v1` adalah kontrak utama

| Aspek | Isi |
| --- | --- |
| **Alasan** | Mobile tidak boleh bergantung pada mekanisme internal SSR/framework. |
| **ADR** | 0003 |
| **Konsekuensi** | Setiap kemampuan bisnis wajib punya endpoint REST. Server Function hanya pembungkus internal web. `apps/mobile` tidak mengaktifkan feature `server`. |

### D-05 — Android prioritas, iOS deferred

| Aspek | Isi |
| --- | --- |
| **Alasan** | Host Windows tidak dapat membangun iOS; butuh macOS + Xcode (F-07, F-08). |
| **ADR** | 0002 (rinci menyusul di 0006) |
| **Konsekuensi** | Tidak ada klaim build iOS lokal. Validasi di CI `macos-14`. Desain mobile tidak boleh mengasumsikan API iOS. |

### D-06 — PostgreSQL 17 + Valkey 8 via Docker Compose

| Aspek | Isi |
| --- | --- |
| **Alasan** | Tidak ada DB native (F-05); Docker CLI tersedia; WSL2 sebagai fallback. |
| **ADR** | 0004 (belum ditulis) |
| **Konsekuensi** | `docker-compose.yml` sudah ada dengan `postgres:17-alpine`, `valkey/valkey:8-alpine`, MinIO, Mailpit. Waktu disimpan UTC. |

### D-07 — Strategi auth berbeda per platform

| Aspek | Isi |
| --- | --- |
| **Strategi web** | Cookie `HttpOnly` + `SameSite` + CSRF double-submit. |
| **Strategi mobile** | Access token pendek + refresh token dengan rotasi, disimpan di secure storage platform. |
| **Alasan** | Perbedaan kemampuan platform: browser punya cookie jar, mobile punya secure storage. |
| **ADR** | 0005 (belum ditulis) |
| **Konsekuensi** | Use case autentikasi sama; hanya transport dan penyimpanan kredensial yang berbeda. Keduanya harus lewat `/api/v1`. |

### D-08 — Spaced repetition baseline = SM-2

| Aspek | Isi |
| --- | --- |
| **Alasan** | FSRS belum diimplementasikan dan belum tervalidasi; dilarang mengklaim yang belum dipakai. |
| **ADR** | 0007 (rencana, fase learning engine) |
| **Konsekuensi** | Algoritma berada di `crates/spaced-repetition` sebagai fungsi murni dengan waktu sebagai parameter, sehingga dapat diuji tanpa I/O. |

### D-09 — Bahasa UI default = Indonesia, i18n lewat crate internal

| Aspek | Isi |
| --- | --- |
| **Alasan** | Target pengguna Indonesia; kebutuhan multibahasa UI di masa depan. |
| **ADR** | 0008 (rencana) |
| **Konsekuensi** | Tidak ada string UI hardcoded di komponen. Semua lewat `crates/localization`. Pilihan backend (`fluent` vs `rust-i18n`) diputuskan saat implementasi. |

---

## 6. Diagram Ketertelusuran Keputusan

```mermaid
flowchart TB
    subgraph AUDIT["Phase 0 — Audit"]
        F["Temuan F-01 … F-10"]
        D["Keputusan D-01 … D-09"]
    end

    subgraph ADRS["Phase 1 — ADR"]
        A1["ADR-0001<br/>Rust-first"]
        A2["ADR-0002<br/>Dioxus 0.7.10"]
        A3["ADR-0003<br/>Axum + satu proses"]
        A4["ADR-0004<br/>PostgreSQL + SQLx<br/>(belum ditulis)"]
        A5["ADR-0005<br/>Auth<br/>(belum ditulis)"]
        A6["ADR-0006<br/>Offline + iOS<br/>(belum ditulis)"]
    end

    subgraph ARCH["Dokumen Arsitektur"]
        SA["system-architecture.md"]
        TS["technology-stack.md"]
        FS["folder-structure.md"]
        DD["domain-design.md"]
        DP["deployment-architecture.md"]
    end

    F --> D
    D --> A1
    D --> A2
    D --> A3
    D --> A4
    D --> A5
    D --> A6

    A1 --> SA
    A1 --> TS
    A2 --> SA
    A2 --> TS
    A3 --> SA
    A3 --> DP
    A1 --> FS
    A3 --> DD
```

---

## 7. Dependency

| Dokumen | Hubungan |
| --- | --- |
| `docs/00-discovery/01-repository-audit.md` | Sumber temuan dan keputusan awal. |
| `docs/README.md` §3 | Indeks status dokumen; diselaraskan dengan tabel §3 di sini. |
| `docs/02-architecture/system-architecture.md` | Menjelaskan konsekuensi D-03/D-04 secara teknis. |
| `docs/02-architecture/technology-stack.md` | Menjelaskan D-01, D-02, D-06 secara teknis. |
| `docs/adr/*` | Rincian tiap keputusan. |
| `docs/03-database/*` | Akan merujuk ADR-0004. |
| `docs/08-security/*` | Akan merujuk ADR-0005. |

---

## 8. Contoh Konkret

**Contoh ADR yang benar** (ringkas, menunjukkan keputusan yang dapat dieksekusi):

```markdown
# ADR-0007 — Spaced repetition memakai SM-2

## Status
Proposed

## Date
2026-12-07

## Context
Belum ada implementasi SRS. FSRS menjanjikan akurasi lebih baik tetapi memerlukan
pelatihan parameter dan data review nyata yang belum ada. Mengklaim FSRS tanpa
memakainya melanggar AGENTS.md §2.

## Decision
Baseline memakai SM-2. Algoritma diimplementasikan sebagai fungsi murni di
`crates/spaced-repetition`, menerima `now` sebagai parameter.

## Consequences
(+) Dapat diimplementasikan dan diuji hari ini tanpa data historis.
(+) Fungsi murni → unit test deterministik.
(−) Retensi jangka panjang kemungkinan lebih rendah daripada FSRS.
(−) Migrasi ke FSRS nanti memerlukan backfill parameter; harus direncanakan.

## Alternatives Considered
1. **FSRS** — ditolak sementara: butuh data & validasi.
2. **Leitner box** — ditolak: terlalu sederhana untuk target produk.

## References
- AGENTS.md §2
- docs/00-discovery/01-repository-audit.md D-08
```

**Contoh penulisan supersede yang benar:**

```markdown
# ADR-0002 — Dioxus framework

## Status
Superseded by ADR-0010 (Dioxus 0.8 migration)

<!-- ADR ini TIDAK dihapus. Isi historis dipertahankan apa adanya. -->
```

---

## 9. Security Consideration

| Risiko | Mitigasi |
| --- | --- |
| Keputusan keamanan "hilang" tanpa jejak | Setiap keputusan yang menyentuh auth, permission, atau secret wajib punya ADR. |
| Infrastruktur terdokumentasi lebih permisif dari praktik | Dokumen deployment dan ADR harus menyatakan default aman (deny by default). |
| ADR disunting untuk membenarkan keadaan | Append-only + tanggal keputusan; perubahan ditangani lewat supersede. |
| Constraint environment bocor jadi alasan melonggarkan keamanan | D-01/D-02 dinyatakan tegas sebagai constraint environment, bukan desain aplikasi. |

---

## 10. Acceptance Criteria

- [ ] Setiap ADR yang berstatus *Accepted* memiliki tujuh bagian wajib (Status, Date,
      Context, Decision, Consequences, Alternatives, References).
- [ ] Tidak ada nomor ADR yang bolong atau dobel.
- [ ] Tabel §4 memetakan **semua** temuan F-01…F-10 ke minimal satu keputusan.
- [ ] Tabel §5 memuat **semua** D-01…D-09 dengan ADR tujuan.
- [ ] Setiap ADR baru menambahkan satu baris di §3 pada commit yang sama.
- [ ] Tidak ada ADR yang dihapus; perubahan ditandai `Superseded by`.
- [ ] ADR yang belum ditulis **tidak** disajikan sebagai sudah final.

---

## 11. Referensi

- `docs/adr/0001-rust-first-architecture.md`
- `docs/adr/0002-dioxus-framework.md`
- `docs/adr/0003-axum-backend.md`
- `docs/00-discovery/01-repository-audit.md` §9, §10
- `docs/README.md` §3, §4
- Michael Nygard, *Documenting Architecture Decisions*:
  <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- ADR GitHub organization: <https://adr.github.io/>
