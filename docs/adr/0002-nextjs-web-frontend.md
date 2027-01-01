# ADR-0002 — Next.js Web Frontend

| Field | Nilai |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2027-01-01 |
| **Deciders** | Lead produk / arsitek proyek |
| **Supersedes** | ADR-0001 §Decision 1 untuk lapisan **frontend web learner** |
| **Diperbarui oleh** | ADR-0008 untuk lapisan komponen UI & sistem visual (shadcn/ui → HeroUI v3) |
| **Superseded by** | — |

---

## Context

ADR-0001 menetapkan seluruh sistem ditulis dalam Rust, termasuk frontend web learner
memakai Dioxus 0.7.10. Implementasi vertical slice web Dioxus sudah berjalan (landing,
katalog, detail kursus, lesson player, dashboard), tetapi evaluasi visual menunjukkan
kualitas antarmuka yang jauh dari standar produk pembelajaran modern. Iterasi desain
di Dioxus juga lambat karena ekosistem komponen siap pakai, tooling CSS, dan alur kerja
frontend belum matang dibanding ekosistem web arus utama.

Kebutuhan yang mengikat:

1. **Frontend web learner tampil ringan, rapi, dan mudah diiterasi** tanpa membangun
   primitif UI dari nol.
2. **Backend tetap Rust-first** — Axum 0.8.9, SQLx 0.9.1, PostgreSQL 17, dan kontrak
   `/api/v1` tidak berubah; aturan bisnis dan penilaian tetap server-authoritative.
3. **Tidak ada BFF baru** — frontend memanggil endpoint `/api/v1` yang sama dengan
   klien lain.
4. Lingkungan referensi Windows 11 (tanpa komponen iOS/macOS) tetap terpenuhi.

---

## Decision

Frontend web learner (`apps/web`) diganti ke **Next.js 16.5.3 (App Router)** dengan
**React 19.3.1**, **TypeScript**, **Tailwind CSS 4.3.3**, dan komponen **shadcn/ui**
gaya `radix-nova` di atas paket `radix-ui`, ditambah `lucide-react` untuk ikon.

> **Catatan (2027-01-01):** lapisan komponen UI dan sistem visual telah diganti
> ke **HeroUI v3 + motion + NumberFlow + canvas-confetti + sonner** dengan arah
> visual *Playful Clay*. Lihat [ADR-0008](./0008-heroui-web-ui-stack.md). Keputusan
> framework Next.js/React/Tailwind dan batas backend di ADR ini tetap berlaku.

### 1. Pemilihan stack frontend

| Komponen | Pilihan | Alasan |
| --- | --- | --- |
| Framework | Next.js 16.5.3 (App Router) | Routing file-based, build/typecheck matang, SSR/SSG tersedia untuk halaman publik |
| UI runtime | React 19.3.1 | Ekosistem komponen terluas |
| Bahasa | TypeScript (strict) | Kontrak DTO dicerminkan di `src/lib/types.ts` dan dicek saat build |
| Styling | Tailwind CSS 4.3.3 | Utilitas cepat, konsisten dengan token desain di `globals.css` |
| Komponen | shadcn/ui (`radix-nova`) + `radix-ui` | Komponen aksesibel yang bisa diubah langsung di repo, bukan dependensi kotak hitam |
| Ikon | `lucide-react` | Ringan, konsisten, tree-shakeable |
| Utilitas kelas | `cn` (`src/lib/utils.ts`) | Penggabung kelas Tailwind tanpa dependensi tambahan |

### 2. Batas dengan backend Rust

- Backend Rust **tidak berubah**: `apps/api-server` tetap Axum 0.8.9 di atas Tokio 1.54
  dengan SQLx 0.9.1 dan PostgreSQL 17.
- Frontend berjalan sebagai proses terpisah di `http://127.0.0.1:8081` (dev/start) dan
  memanggil API di `NEXT_PUBLIC_API_URL` (default `http://127.0.0.1:8080`).
- `apps/web` dikeluarkan dari workspace Cargo; Cargo workspace tidak lagi mengompilasi
  frontend web.
- Kontrak `/api/v1` tidak berubah. Semua DTO mengikuti `crates/api-contracts`; tidak ada
  aturan penilaian, XP, atau streak yang disalin ke klien.

### 3. Cakupan slice

Route yang dipertahankan: `/`, `/login`, `/register`, `/catalog`, `/course/[id]`,
`/lesson/[id]`, `/dashboard`, plus halaman 404. Sesi disimpan di `localStorage`
(`lingua.access_token`, `lingua.refresh_token`) dengan `useSyncExternalStore` — tradeoff
yang sama dengan slice Dioxus sebelumnya dan direncanakan diganti cookie HttpOnly.

Aplikasi Dioxus lama diarsipkan ke luar repository sebelum diganti. `apps/admin` dan
`apps/mobile` tetap belum dibuat; bila nanti dibangun, keputusan framework-nya
memerlukan ADR tersendiri.

---

## Consequences

### Positif

- Akses komponen aksesibel siap pakai (Radix/shadcn) mempercepat perbaikan kualitas UI.
- Iterasi desain dan verifikasi visual di browser jauh lebih cepat (hot reload, DevTools).
- Frontend tetap tipis: tidak ada state global berat, hanya `api.ts`, tipe DTO, dan
  provider sesi.
- Backend dan kontrak API tetap satu sumber kebenaran; klien tetap tidak bisa memalsukan
  skor karena penilaian di server.

### Negatif

- **Dua bahasa pemrograman** di repo (Rust + TypeScript); DTO di `src/lib/types.ts`
  adalah cermin manual dari `api-contracts`, sehingga perubahan kontrak harus
  disinkronkan manual.
- **Dua proses runtime** saat dev (`api-server` dan Next.js) dan dua toolchain
  (Rust + Node.js 20+). Docker Compose belum memasukkan service web.
- `localStorage` tetap terbaca XSS; hardening cookie HttpOnly ditunda.
- Tidak ada lagi SSR data dari backend Rust; halaman mengambil data di client setelah
  hidrasi (halaman publik seperti `/` dan `/catalog` tetap di-render Next.js, datanya
  diambil di client).

### Netral

- ADR-0001 tetap berlaku untuk backend, domain, infrastruktur, dan rencana mobile.
  Conditional Rust-first tidak berlaku untuk frontend web learner.
- Jika Next.js dipakai juga untuk admin di masa depan, perlu ADR lanjutan yang mengatur
  cakupan, deployment, dan auth.

---

## Alternatives Considered

### 1. Mempertahankan Dioxus web dan memperbaiki CSS manual

**Ditolak pengguna.** Kualitas visual dan kecepatan iterasi dinilai belum memadai;
membangun ulang primitif UI di Rust memperlambat pembelajaran produk.

### 2. SvelteKit / Nuxt / Vite + React

**Ditolak.** Next.js dipilih agar routing, build, dan konvensi App Router sudah standar;
perpindahan ke opsi lain tidak memberi keuntungan berarti untuk slice ini.

### 3. Library komponen berat (MUI, Ant Design, Chakra)

**Ditolak.** Bobot CSS/JS besar dan gaya visual sulit disesuaikan; shadcn/ui dengan
Radix memberi kontrol penuh atas kode komponen dan token desain.

### 4. BFF Next.js yang memegang sesi dan meneruskan request ke Rust

**Ditolak untuk slice ini.** Menambah lapisan, kompleksitas auth, dan potensi
menyimpang dari kontrak `/api/v1`. Frontend memanggil API langsung dengan CORS yang
sudah dikonfigurasi.

---

## References

**Internal**

- `AGENTS.md` §2, §4, §6, §13
- `docs/adr/0001-rust-first-architecture.md`
- `docs/05-frontend/web-architecture.md`
- `docs/02-architecture/technology-stack.md`
- `crates/api-contracts/src/lib.rs`
- `apps/web/src/lib/api.ts`, `apps/web/src/lib/types.ts`

**Eksternal**

- Next.js 16 documentation: <https://nextjs.org/docs>
- React 19 documentation: <https://react.dev/>
- Tailwind CSS v4 documentation: <https://tailwindcss.com/docs>
- shadcn/ui (Radix base): <https://ui.shadcn.com/docs>
- Radix Primitives: <https://www.radix-ui.com/primitives>
