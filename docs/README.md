# Dokumentasi Lingua

> **Dokumentasi ini adalah sumber kebenaran proyek.** Bila isi dokumen bertentangan
> dengan kode, salah satunya harus diperbaiki dalam commit yang sama — bukan dibiarkan
> menyimpang.
>
> Entry point untuk AI agent: [`../AGENTS.md`](../AGENTS.md).

---

## 1. Cara Membaca Dokumentasi Ini

Jika kamu **baru** di proyek ini, baca dengan urutan:

1. [`00-discovery/01-repository-audit.md`](./00-discovery/01-repository-audit.md) — kondisi nyata environment, risiko, dan keputusan awal.
2. [`01-product/product-requirements.md`](./01-product/product-requirements.md) — apa yang dibangun dan untuk siapa.
3. [`02-architecture/system-architecture.md`](./02-architecture/system-architecture.md) — bagaimana sistem disusun.
4. [`03-database/database-design.md`](./03-database/database-design.md) — model data.
5. [`04-backend/api-conventions.md`](./04-backend/api-conventions.md) — kontrak API.
6. `adr/` — **mengapa** keputusan diambil seperti itu.

Jika kamu **mengerjakan fitur**, baca dokumen domain terkait:

| Kamu mengerjakan | Baca |
| --- | --- |
| Auth, session, token | `04-backend/authentication.md`, `04-backend/authorization.md`, `08-security/*` |
| Skema DB, index, migrasi | `03-database/*` |
| Halaman web / komponen | `05-frontend/*`, `02-architecture/design-system.md`-equivalent |
| Aplikasi mobile | `06-mobile/*` |
| Lesson, exercise, scoring | `07-learning-engine/*` |
| Review / SRS | `07-learning-engine/spaced-repetition.md` |
| Deployment, CI | `10-devops/*` |
| Admin / authoring | `11-operations/*` |

---

## 2. Struktur Direktori

```text
docs/
├── README.md                      ← indeks ini
├── 00-discovery/                  ← audit & feasibility (Phase 0)
├── 01-product/                    ← PRD, vision, persona, journey, scope, roadmap
├── 02-architecture/               ← system design, ADR ringkas, stack, domain, deployment
├── 03-database/                   ← desain DB, ERD, index, migrasi, seed
├── 04-backend/                    ← guide, konvensi API, referensi, auth, error, job, storage
├── 05-frontend/                   ← arsitektur web/admin, design system, komponen, routing, a11y
├── 06-mobile/                     ← arsitektur, navigasi, offline, storage, audio, build Android/iOS
├── 07-learning-engine/            ← sistem belajar, lesson, exercise, vocab, SRS, progress, gamifikasi
├── 08-security/                   ← policy, threat model, privacy, permission, audit, backup
├── 09-testing/                    ← strategi, unit, integrasi, e2e, checklist QA
├── 10-devops/                     ← setup, docker, CI/CD, deployment, monitoring, troubleshooting
├── 11-operations/                 ← panduan admin, authoring, release, maintenance
└── adr/                           ← Architecture Decision Records (append-only)
```

---

## 3. Status Dokumen

Legenda: ✅ selesai · 🚧 sedang ditulis · ⬜ belum dimulai · 🧊 ditunda (blocked eksternal)

### 00 — Discovery

| Dokumen | Status | Pemilik |
| --- | --- | --- |
| `01-repository-audit.md` | ✅ | Lead |

### 01 — Product

| Dokumen | Status |
| --- | --- |
| `product-requirements.md` | ✅ |
| `product-vision.md` | ✅ |
| `user-personas.md` | ✅ |
| `user-journeys.md` | ✅ |
| `feature-scope.md` | ⬜ |
| `roadmap.md` | ⬜ |

### 02 — Architecture

| Dokumen | Status |
| --- | --- |
| `system-architecture.md` | ✅ |
| `architecture-decisions.md` | ✅ |
| `folder-structure.md` | ✅ |
| `technology-stack.md` | ✅ |
| `domain-design.md` | ✅ |
| `deployment-architecture.md` | ✅ |

### 03 — Database

| Dokumen | Status |
| --- | --- |
| `database-design.md` | ✅ (§17 mencatat migration `0001`–`0005` yang sudah berjalan) |
| `entity-relationship.md` | ⬜ |
| `database-indexing.md` | ⬜ |
| `database-migrations.md` | ⬜ |
| `seed-data.md` | ⬜ |

### 04 — Backend

| Dokumen | Status |
| --- | --- |
| `backend-guide.md` | ⬜ |
| `api-conventions.md` | ⬜ |
| `api-reference.md` | ✅ (endpoint yang berjalan saja, termasuk auth lengkap/profil/review) |
| `authentication.md` | ⬜ |
| `authorization.md` | ⬜ |
| `error-handling.md` | ⬜ |
| `background-jobs.md` | ⬜ |
| `storage.md` | ⬜ |

### 05 — Frontend

| Dokumen | Status |
| --- | --- |
| `web-architecture.md` | ✅ |
| `admin-architecture.md` | ⬜ |
| `design-system.md` | ⬜ |
| `component-guidelines.md` | ⬜ |
| `routing.md` | ⬜ |
| `accessibility.md` | ⬜ |

### 06 — Mobile

| Dokumen | Status |
| --- | --- |
| `mobile-architecture.md` | ⬜ |
| `mobile-navigation.md` | ⬜ |
| `offline-mode.md` | ⬜ |
| `local-storage.md` | ⬜ |
| `audio-system.md` | ⬜ |
| `android-build.md` | ⬜ |
| `ios-build.md` | 🧊 (butuh runner macOS) |

### 07 — Learning Engine

| Dokumen | Status |
| --- | --- |
| `learning-system.md` | ⬜ |
| `lesson-engine.md` | ⬜ |
| `exercise-types.md` | ⬜ |
| `vocabulary-system.md` | ⬜ |
| `spaced-repetition.md` | ⬜ |
| `progress-tracking.md` | ⬜ |
| `gamification.md` | ⬜ |
| `content-sources.md` | ✅ (sumber internet, lisensi, dan batas penggunaan materi) |

### 08 — Security

| Dokumen | Status |
| --- | --- |
| `security-policy.md` | ⬜ |
| `threat-model.md` | ⬜ |
| `privacy.md` | ⬜ |
| `permissions.md` | ⬜ |
| `audit-logging.md` | ⬜ |
| `backup-recovery.md` | ⬜ |

### 09 — Testing

| Dokumen | Status |
| --- | --- |
| `testing-strategy.md` | ⬜ |
| `unit-testing.md` | ⬜ |
| `integration-testing.md` | ⬜ |
| `e2e-testing.md` | ⬜ |
| `qa-checklist.md` | ⬜ |

### 10 — DevOps

| Dokumen | Status |
| --- | --- |
| `development-setup.md` | ✅ (2027-01-01) |
| `docker-guide.md` | ⬜ |
| `ci-cd.md` | ✅ (workflow tertulis; run GitHub menunggu push) |
| `production-deployment.md` | ⬜ |
| `monitoring.md` | ⬜ |
| `troubleshooting.md` | ⬜ |

### 11 — Operations

| Dokumen | Status |
| --- | --- |
| `admin-user-guide.md` | ⬜ |
| `content-authoring-guide.md` | ⬜ |
| `release-management.md` | ⬜ |
| `maintenance.md` | ⬜ |

### ADR

| ADR | Judul | Status |
| --- | --- | --- |
| `0001` | Rust-first architecture | ✅ Accepted (web learner digantikan ADR-0002) |
| `0002` | [Next.js web frontend](./adr/0002-nextjs-web-frontend.md) | ✅ Accepted |
| `0003` | Axum backend | ⬜ belum ditulis |
| `0004` | PostgreSQL + SQLx | ⬜ belum ditulis |
| `0005` | Authentication strategy | ⬜ belum ditulis |
| `0006` | Mobile offline strategy & iOS deferral | ⬜ belum ditulis |
| `0007` | Dioxus untuk admin/mobile (rencana) | ⬜ belum ditulis |
| `0008` | [HeroUI v3, Motion, dan Visual Clay untuk web learner](./adr/0008-heroui-web-ui-stack.md) | ✅ Accepted (melengkapi ADR-0002) |
| `0009` | [Akun Lengkap, Review SM-2, dan Tipe Latihan Baru](./adr/0009-account-review-exercises.md) | ✅ Accepted (melengkapi ADR-0002 dan ADR-0008) |
| `0010` | [Bahasa Arab RTL, Kosakata Terstruktur, dan Ilustrasi Pembelajaran](./adr/0010-illustrations-rtl-content.md) | ✅ Accepted (melengkapi ADR-0002, ADR-0008, dan ADR-0009) |

Keputusan yang belum punya ADR sendiri dirangkum sementara di
[`02-architecture/architecture-decisions.md`](./02-architecture/architecture-decisions.md).
ADR wajib dibuat sebelum keputusan terkait mulai diimplementasikan.

---

## 4. Aturan Kontribusi Dokumentasi

1. **Setiap dokumen wajib memuat:** tujuan, ruang lingkup, isi teknis, diagram (bila relevan), contoh konkret, dependency, security consideration, acceptance criteria, referensi resmi.
2. **Diagram memakai Mermaid** (bukan gambar raster atau ASCII art untuk alur).
3. **Dilarang menulis template kosong.** Dokumen dengan heading tapi tanpa isi berarti dianggap belum selesai.
4. **Jangan mengklaim sesuatu "sudah diimplementasikan"** bila belum ada kode + test yang membuktikannya. Gunakan status eksplisit: *direncanakan*, *dalam pengerjaan*, *selesai + terverifikasi*.
5. **Perubahan arsitektur** → ADR baru. ADR lama tidak dihapus; diberi status `Superseded by ADR-XXXX`.
6. **Versi framework wajib disebut** saat memberi contoh API (mis. "Next.js 16.5.3", "React 19.3.1", "Axum 0.8.9", "SQLx 0.9.1").
7. Update tabel status di §3 setiap kali dokumen ditambahkan atau diselesaikan.

---

## 5. Referensi Resmi

| Area | Sumber |
| --- | --- |
| Next.js 16 | <https://nextjs.org/docs> |
| React 19 | <https://react.dev/> |
| HeroUI v3 (React Aria) | <https://www.heroui.com/docs> |
| Motion for React | <https://motion.dev/docs/react> |
| Tailwind CSS v4 | <https://tailwindcss.com/docs> |
| Dioxus 0.7 (rencana admin/mobile) | <https://dioxuslabs.com/learn/0.7/> · <https://dioxuslabs.com/learn/0.7/llms-full.txt> |
| Axum | <https://docs.rs/axum/latest/axum/> |
| SQLx | <https://docs.rs/sqlx/latest/sqlx/> |
| Tokio | <https://tokio.rs/> |
| PostgreSQL 17 | <https://www.postgresql.org/docs/17/> |
| Rust | <https://doc.rust-lang.org/book/> |

Dokumentasi versi lama (blog, Stack Overflow, tutorial Dioxus 0.5/0.6) **tidak boleh** dijadikan dasar implementasi tanpa verifikasi terhadap versi yang dipin.
