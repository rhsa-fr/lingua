# ADR-0008 — HeroUI v3, Motion, dan Visual Clay untuk Web Learner

| Field | Nilai |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2027-01-01 |
| **Deciders** | Lead produk / arsitek proyek |
| **Supersedes** | ADR-0002 §Decision 1 untuk lapisan komponen & desain `apps/web` |
| **Superseded by** | — |

---

## Context

ADR-0002 menetapkan `apps/web` memakai Next.js 16.5.3 + React 19.3.1 +
Tailwind CSS 4.3.3 + shadcn/ui (`radix-nova`) + `radix-ui`. Setelah slice pertama
berjalan, evaluasi visual pengguna menunjukkan tampilan **kurang menarik, minim
ikon/badge/isi, dan terasa kaku**. Pengguna meminta perombakan tampilan memakai
library UI populer yang menarik, lebih banyak ilustrasi, dan animasi, tanpa
mengorbankan aturan proyek:

1. Backend Rust/Axum, kontrak `/api/v1`, dan penilaian server-authoritative tidak
   berubah.
2. Tidak boleh ada UI palsu, tombol mati, data dummy, atau tautan ke halaman yang
   belum ada.
3. Semua teks UI berbahasa Indonesia; aksesibilitas (fokus terlihat, target sentuh
   ≥ 44px, kontras ≥ 4.5:1, `prefers-reduced-motion`) dan lebar minimum 320px
   wajib terjaga.
4. Environment Windows 11 + Node.js 20+; tidak ada langkah build tambahan di luar
   Next.js.

## Decision

Lapisan UI `apps/web` diganti dari shadcn/ui ke **HeroUI v3** (`@heroui/react`
3.2.9 + `@heroui/styles` 3.2.9, di atas React Aria + Tailwind CSS v4), dipadukan
dengan **motion** 15.1.0, **@number-flow/react** 0.6.2, **canvas-confetti** 1.9.4,
dan **sonner** 2.0.8. `lucide-react` dan util `cn` dipertahankan. Identitas visual
baru memakai arah **Playful Clay / Vibrant Learning** dengan ilustrasi SVG lokal
(maskot kucing membaca buku, doodle dekoratif) dan animasi yang menghormati
`prefers-reduced-motion`.

### 1. Perubahan stack frontend

| Komponen | Sebelum (ADR-0002) | Sesudah (ADR-0008) | Alasan |
| --- | --- | --- | --- |
| Komponen UI | shadcn/ui (`radix-nova`) + `radix-ui` | `@heroui/react` 3.2.9 + `@heroui/styles` 3.2.9 | Komponen siap pakai (Button, Card, Chip, TextField, ProgressBar, Skeleton) berbasis React Aria, gaya dapat di-override lewat token CSS Tailwind v4 |
| Animas gerak | `tw-animate-css` | `motion` 15.1.0 (`motion/react`) | Animasi deklaratif untuk hero, scroll reveal, dan transisi; dibungkus `MotionConfig reducedMotion="user"` |
| Angka animasi | — | `@number-flow/react` 0.6.2 | Counter XP, level, streak, dan statistik katalog terasa hidup |
| Perayaan | — | `canvas-confetti` 1.9.4 | Confetti saat pelajaran lulus; hanya dimuat dinamis jika `prefers-reduced-motion` bukan `reduce` |
| Notifikasi | — | `sonner` 2.0.8 | Toast sukstif (enroll kursus) yang konsisten dan aksesibel |
| Ikon & util | `lucide-react`, `cn` | tetap | Tidak berubah |

Dependensi yang dihapus: `shadcn`, `radix-ui`,
`class-variance-authority`, `tw-animate-css`, folder `src/components/ui/`, dan
`components.json`.

### 2. Sistem visual

- Font: `Baloo_2` (display) + `Plus_Jakarta_Sans` (body) via `next/font/google`.
- Palet clay: kertas lavender `#F5F3FF`, tinta `#1F1B4E`, indigo `#4F46E5`, sun
  `#FFD43B`, lime `#C9F158`, coral `#FF7A59`, sky `#5CC8FF`.
- Utilitas kustom di `globals.css`: `.clay-card`, `.clay-hover`, `.action-pop`,
  dot grid, marker highlight, blob drift, marquee, dan aturan
  `prefers-reduced-motion`.
- Ilustrasi dibuat sebagai komponen SVG inline (`Mascot`, `DecorativeDoodles`,
  `HeroVisual`, `MascotScene`) sehingga tidak bergantung aset eksternal atau
  hotlink.

### 3. Cakupan halaman & konten

Route tetap sama: `/`, `/catalog`, `/course/[id]`, `/lesson/[id]`, `/login`,
`/register`, `/dashboard`, dan halaman 404. Pengayaan konten hanya memakai data
nyata dari API atau fakta fitur yang sudah terimplementasi (8 tipe latihan, ambang
lulus 70%, penilaian di server, XP/streak, belum ada aplikasi native). Tidak ada
testimoni, angka, atau tautan fiktif.

### 4. Batas dengan backend

Tidak ada perubahan pada backend Rust, skema database, kontrak `/api/v1`, maupun
mekanisme sesi (`localStorage` + `useSyncExternalStore`). `src/lib/api.ts` tetap
satu-satunya modul yang memanggil `fetch`.

## Consequences

### Positif

- Tampilan lebih ekspresif: header kaya (top strip, menu mobile, tab bar bawah),
  footer multi-kolom, ilustrasi maskot, angka animasi, confetti, toast.
- HeroUI menyediakan perilaku aksesibel (React Aria) tanpa memelihara primitif
  sendiri; kode gaya tetap milik repo lewat token dan kelas Tailwind.
- Semua animasi menghormati `prefers-reduced-motion`; confetti hanya dimuat saat
  lulus dan tidak aktif pada mode reduksi gerak.
- Lebih sedikit dependensi tidak terpakai (`shadcn`, `radix-ui`, `cva`,
  `tw-animate-css` dihapus).

### Negatif

- Menambah 4 dependensi runtime (`motion`, `@number-flow/react`,
  `canvas-confetti`, `sonner`) di samping HeroUI.
- Gaya visual lebih khas (clay, warna cerah), sehingga perubahan desain
  selanjutnya perlu disiplin memakai token di `globals.css`.
- HeroUI v3 relatif baru; pembaruan mayor perlu verifikasi ke dokumentasi versi
  terpin (`3.2.9`).

### Netral

- ADR-0002 tetap berlaku untuk pilihan Next.js/TypeScript/Tailwind dan batas
  backend; keputusan lapisan komponen & visual mengikuti ADR ini.
- Rencana hardening cookie HttpOnly dan fitur yang belum ada (review/SRS, admin,
  mobile, verifikasi email SMTP, rate limiting) tidak berubah.

## Alternatives Considered

### 1. Tetap shadcn/ui dan hanya menambah kelas Tailwind

**Ditolak.** Pengguna menilai tampilan sebelumnya kurang menarik dan kaku; tetap
di shadcn memperlambat pengayaan komponen dan tidak menyelesaikan masalah
identitas visual.

### 2. MUI / Ant Design / Chakra UI

**Ditolak.** Bundle besar, gaya sulit disesuaikan dengan arah playful clay, dan
pengalaman integrasi dengan Tailwind v4 serta App Router kurang langsung.

### 3. Library animasi GSAP / Framer Motion lama

**Ditolak.** `motion` (penerus Framer Motion) sudah mendukung React 19 dan
integrasi langsung dengan `MotionConfig reducedMotion="user"`; menambah GSAP
berarti dua sistem animasi.

### 4. Aset gambar/foto stok eksternal

**Ditolak.** Menambah ketergantungan jaringan dan risiko lisensi; ilustrasi SVG
inline lokal lebih ringan, dapat dianimasikan, dan konsisten dengan palet.

## References

**Internal**

- `AGENTS.md` §2, §6, §13
- `docs/adr/0002-nextjs-web-frontend.md`
- `docs/05-frontend/web-architecture.md`
- `docs/02-architecture/technology-stack.md`
- `apps/web/src/app/globals.css`
- `apps/web/package.json`

**Eksternal**

- HeroUI v3 documentation: <https://www.heroui.com/docs>
- React Aria: <https://react-spectrum.adobe.com/react-aria/>
- Motion for React: <https://motion.dev/docs/react>
- Number Flow: <https://number-flow.barvian.me/>
- canvas-confetti: <https://github.com/catdad/canvas-confetti>
- Sonner: <https://sonner.emilkowal.ski/>
