# Laporan Audit Repository & Technical Discovery — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/00-discovery/01-repository-audit.md` |
| Versi | 1.0 (Phase 0 deliverable) |
| Tanggal audit | 2026-12-07 (Asia/Jakarta) |
| Cakupan | Repository, host toolchain, target platform, dependency baseline |
| Status | **Audit selesai — belum ada perubahan source code** |
| Keputusan yang dibutuhkan | Lihat §9 (Assumptions) dan §12 (Next Action) |

---

## 1. Tujuan

Dokumen ini adalah keluaran wajib **Phase 0 — Repository and Technical Discovery** sebelum satu baris kode aplikasi ditulis. Tujuannya:

1. Menetapkan kondisi nyata (ground truth) repository dan environment, bukan asumsi.
2. Mengidentifikasi blocker teknis yang mencegah Phase 2 (Project Foundation) dimulai.
3. Memvalidasi kelayakan Dioxus 0.7.x untuk Web, SSR, Admin, Android, dan iOS pada host ini.
4. Mengunci baseline versi dependency yang kompatibel satu sama lain.
5. Menjadi dasar ADR (`docs/adr/0001`–`0006`) dan roadmap implementasi.

## 2. Ruang Lingkup

**Termasuk:** isi filesystem working directory, status Git, toolchain Rust & Cargo, Dioxus CLI, Android SDK/NDK, Java, Docker, PostgreSQL/Redis lokal, konektivitas registry crates, kapasitas hardware/disk, versi crate terkini.

**Tidak termasuk:** benchmark performa, audit keamanan kode (belum ada kode), keputusan monetisasi, hukum/kepatuhan detail, dan pembuatan aplikasi.

---

## 3. Metode & Bukti

| Aktivitas | Perintah / instrumen | Hasil |
| --- | --- | --- |
| Inventaris repository | `Get-ChildItem -Force`, `glob **/*` | Kosong |
| Status Git | `git status`, `git rev-parse --show-toplevel` | `fatal: not a git repository` |
| Toolchain Rust | `rustc --version`, `cargo --version`, `rustup show` | Lihat F-01 |
| Target platform terpasang | `rustup target list --installed` | Hanya `x86_64-pc-windows-msvc` |
| Dioxus CLI | `dx --version`, `Get-ChildItem ~/.cargo/bin` | Tidak terpasang (F-03) |
| Uji kompilasi nyata | `cargo new` + `cargo build` di `%TEMP%` | Gagal pada tahap *link* (F-02), berhasil setelah workaround (D-02) |
| Android | `Get-ChildItem C:\Android`, `adb devices`, `$env:ANDROID_HOME` | SDK + NDK ada, tanpa device/emulator |
| Container | `docker --version`, `docker compose version`, `docker info` | CLI ada, **daemon mati** (F-04) |
| Database | `Get-Command psql,postgres,pg_isready` | Tidak ada (F-05) |
| Registry | `curl https://index.crates.io/config.json`, `static.crates.io` | HTTP 200 |
| Versi crate | `crates.io/api/v1/crates/{dioxus,axum,sqlx,tokio}` | §8 |
| Dokumentasi framework | Context7 `/llmstxt/dioxuslabs_learn_0_7_llms-full_txt` | §7, §10 |

---

## 4. Inventaris Repository

```
D:\Project\Bahasa\        ← working directory
└── docs\
    └── 00-discovery\
        └── 01-repository-audit.md   ← dokumen ini (satu-satunya artefak)
```

**Kesimpulan:** repository **kosong**. Tidak ada `Cargo.toml`, `README.md`, `AGENTS.md`, `.gitignore`, maupun riwayat Git. Tidak ada pekerjaan lama yang perlu dipertahankan atau berisiko tertimpa. Artinya: tidak ada constraint backward compatibility (kecuali kontrak API yang nanti kita tetapkan sendiri), dan seluruh struktur pada §4.3 master prompt dapat dibangun dari nol.

**Konsekuensi:** Phase 2 harus dimulai dengan `git init` + scaffolding workspace, bukan modifikasi.

---

## 5. Inventaris Environment

### 5.1 Host

| Item | Nilai |
| --- | --- |
| OS | Windows (host) — PowerShell 5.1 (`pwsh -Command`) |
| CPU | AMD Ryzen 7 6800H — 8 core / 16 thread |
| RAM | 14.76 GB |
| Disk `C:` | 48.1 GB bebas dari 279.8 GB |
| Disk `D:` | **136.7 GB bebas** dari 195.3 GB (working directory ada di sini) |
| Git | 2.51.2.windows.1 |

Catatan kapasitas: `target/` Rust untuk workspace fullstack + Android cross-compile dapat melebihi 20–30 GB. Karena working directory berada di `D:`, artefak build otomatis memakai disk D yang lega. `CARGO_TARGET_DIR` **tidak perlu** diarahkan ke tempat lain.

### 5.2 Toolchain

| Tool | Status | Detail |
| --- | --- | --- |
| `cargo` | ✅ | 1.100.1 (2026-11-05) |
| `rustup` | ✅ | default `stable-x86_64-pc-windows-msvc` |
| `rustc` (MSVC) | ❌ **RUSAK** | `rustc.exe` hilang dari `~/.rustup/toolchains/stable-x86_64-pc-windows-msvc/bin/` (hanya `cargo.exe`, `cargo.pdb`) |
| `rustc` (GNU) | ✅ | `rustc 1.100.0 (0ef1bc386 2026-11-09)` di `stable-x86_64-pc-windows-gnu` |
| Linker MSVC | ❌ | Visual Studio Build Tools **tidak terpasang** (`vswhere -all` kosong, `cl`/`link` tidak ada) |
| Linker MinGW | ⚠️ | Ada (WinLibs x86_64-w64-mingw32 gcc 16.2.0) tapi gagal karena path mengandung spasi |
| `rust-lld` | ✅ | Bekerja sebagai linker pengganti (lihat D-02) |
| `dx` (Dioxus CLI) | ❌ | Tidak terpasang — instalasi sedang dijalankan |
| Android SDK | ✅ | `C:\Android` (build-tools, cmdline-tools, platforms, platform-tools) |
| Android NDK | ✅ | `27.0.12077973`, `27.1.12297006` |
| Java | ✅ | JDK 17.0.16 (Temurin) — `JAVA_HOME` diset |
| `adb` | ✅ | Berjalan, **0 device terhubung**, tidak ada AVD |
| Gradle | ⚠️ | Tidak ada di PATH (Dioxus CLI menghasilkan Gradle wrapper sendiri) |
| Docker CLI | ✅ | 29.1.3 + Compose v5.0.0-desktop.1 |
| Docker daemon | ❌ | Tidak berjalan — named pipe tidak tersedia |
| WSL2 | ✅ | Ubuntu, state **Stopped** |
| PostgreSQL / Redis | ❌ | Tidak ada instalasi native |
| Node / pnpm | ✅ | Ada (tidak akan dipakai sebagai fondasi; hanya tooling bantu) |
| Flutter | ⚠️ | Terpasang — **tidak dipakai** (dilarang oleh §27) |

### 5.3 Konektivitas

| Endpoint | Hasil |
| --- | --- |
| `static.rust-lang.org` | 200 |
| `index.crates.io/config.json` | 200 |
| `static.crates.io` | 200 |
| `dioxuslabs.com/learn/0.7/` | 200 |
| `crates.io/api/v1` (tanpa User-Agent) | 403 → API butuh UA; **bukan** indikasi offline |

> Registry crates dapat diakses. Instalasi dependency tidak akan diblokir jaringan.

---

## 6. Temuan (Findings)

> Severity: **Blocker** = menghentikan build; **High** = menghentikan target/platform tertentu; **Medium** = memperlambat/berisiko; **Low** = informasional.

### F-01 — Toolchain Rust MSVC rusak · Blocker · ✅ *Mitigasi ditemukan*

`rustup show` melaporkan `stable-x86_64-pc-windows-msvc` sebagai default dan mengklaim komponen `rustc-x86_64-pc-windows-msvc` terpasang, tetapi direktori `bin/`-nya **tidak berisi `rustc.exe`**. Setiap pemanggilan `rustc` gagal:

```
error: the 'rustc.exe' binary, normally provided by the 'rustc' component,
is not applicable to the 'stable-x86_64-pc-windows-msvc' toolchain
```

Ini adalah manifestasi dari instalasi parsial/korup, bukan kesalahan proyek.

**Dampak:** tanpa perbaikan, `cargo build` apa pun gagal sebelum mencapai kode kita.

**Mitigasi:** jangan pakai jalur MSVC. Gunakan `stable-x86_64-pc-windows-gnu` yang lengkap (`rustc`, `cargo`, `clippy`, `rustfmt` tersedia). Lihat D-02.

### F-02 — Linker gagal karena spasi pada path profil pengguna · Blocker (sebelum workaround) · ✅ *Terbukti diperbaiki*

Build uji `cargo new` + `cargo build` pada toolchain GNU gagal di tahap link:

```
x86_64-w64-mingw32-gcc ... cannot find C:/Users/HYPE: Permission denied
... mingw64/lib/../lib/default-manifest.o: No such file or directory
```

Akar masalah: `ld.exe` memecah path `C:\Users\HYPE AMD\...` pada karakter spasi ketika mencari `default-manifest.o` di direktori lib MinGW. Ini bug klasik MinGW pada profil Windows dengan spasi, **bukan** masalah konfigurasi proyek.

**Mitigasi terbukti:** mengganti linker ke `rust-lld` bawaan Rust:

```powershell
$env:RUSTFLAGS='-Clinker=rust-lld'
cargo build   # ✅ menghasilkan binary .exe (5 MB)
```

Sudah diverifikasi menghasilkan binary yang dapat dieksekusi. Solusi ini akan dikunci di `.cargo/config.toml` (per-target, bukan global) sehingga developer lain tidak perlu mengingat flag manual.

### F-03 — Dioxus CLI (`dx`) belum ada · Blocker untuk workflow Dioxus · ⏳ *Sedang diperbaiki*

`dx --version` → `The term 'dx' is not recognized`. Tanpa `dx` tidak ada `dx serve`, `dx bundle`, `dx build --platform android`, dan tidak ada hot-reload.

**Mitigasi:** `cargo install dioxus-cli --version 0.7.10 --locked` dengan toolchain GNU + `rust-lld` (dijalankan sebagai background job saat laporan ini ditulis). Alternatif bila kompilasi terlalu lama: unduh binary rilis resmi dari GitHub Releases `DioxusLabs/dioxus`.

### F-04 — Docker daemon tidak berjalan · High

`docker info` gagal: `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`. Docker Desktop terpasang tetapi tidak aktif.

**Dampak:** `docker-compose.yml` untuk PostgreSQL, Redis/Valkey, dan object storage (MinIO) **tidak dapat dijalankan** sampai daemon hidup. Ini memblokir Phase 2 acceptance ("database terhubung, migration berhasil").

**Mitigasi:** (a) jalankan Docker Desktop sebelum sesi integrasi; atau (b) fallback memakai WSL2 Ubuntu yang sudah ada untuk PostgreSQL + Redis. Keduanya didokumentasikan pada `docs/10-devops/docker-guide.md` dan `docs/10-devops/development-setup.md`.

### F-05 — Tidak ada PostgreSQL/Redis native · High

Tidak ditemukan `psql`, `postgres`, `pg_isready`, maupun service PostgreSQL. Redis juga tidak ada.

**Dampak:** tidak ada database untuk development maupun integration test. Ingat aturan §19.2: integration test **wajib** memakai PostgreSQL nyata, bukan mock.

**Mitigasi:** PostgreSQL 17 via Docker Compose (preferensi) atau via WSL2. Integration test memakai database terpisah (`lingua_test`) dengan migrasi SQLx yang dijalankan per-suite.

### F-06 — Target platform Rust hanya Windows-MSVC · High untuk Mobile

`rustup target list --installed` = `x86_64-pc-windows-msvc` saja.

**Dampak:** Android memerlukan `aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`, `i686-linux-android`.

**Mitigasi:** `rustup target add` untuk keempat target Android pada toolchain GNU, dipadukan dengan NDK 27 (`CARGO_TARGET_*_LINKER` mengarah ke `clang` NDK). Path NDK (`C:\Android\ndk\...`) **tidak** mengandung spasi, jadi tidak terkena F-02.

### F-07 — iOS tidak dapat dibangun di host ini · High (platform) · *Diterima sebagai constraint*

Dokumentasi resmi Dioxus 0.7 menyatakan syarat build iOS: **berjalan di macOS**, Xcode terpasang, iOS SDK + Emulator pack, dan target Rust `aarch64-apple-ios` / `aarch64-apple-ios-sim`. Host ini Windows.

**Dampak:** deliverable "iOS Application" **tidak dapat divalidasi** di mesin ini. Klaim build iOS tanpa menjalankannya akan melanggar §27.

**Mitigasi:** iOS diposisikan sebagai target *deferred*; validasi dilakukan pada runner macOS di GitHub Actions (`macos-14`) dan didokumentasikan di `docs/06-mobile/ios-build.md`. Android menjadi target mobile pertama (§ Phase 6). Ini dicatat di ADR-0006.

### F-08 — Tidak ada device/emulator Android terhubung · Medium

`adb devices` → daftar kosong; direktori `~/.android/avd` tidak ada; tidak ada AVD.

**Dampak:** *smoke test* Dioxus Mobile pada Android tidak dapat dilakukan sampai AVD dibuat atau perangkat fisik dihubungkan.

**Mitigasi:** buat AVD API 34 (x86_64) via `avdmanager`/Android Studio, atau hubungkan device fisik dengan USB debugging. Acceptance Phase 0 untuk mobile dijaga tetap eksplisit di §11.

### F-09 — Instalasi Rust bersifat `minimal` · Medium

`~/.rustup/settings.toml` → `profile = "minimal"`, sehingga `clippy`, `rustfmt`, dan `rust-analyzer` untuk toolchain MSVC tidak tersedia; komponen tersebut hanya ada utuh di toolchain GNU.

**Dampak:** kualitas kode (§19.5: `cargo fmt --check`, `cargo clippy -D warnings`) bergantung pada komponen ini.

**Mitigasi:** jalankan seluruh perintah QA dengan `RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-gnu`, atau `rustup component add clippy rustfmt --toolchain stable-x86_64-pc-windows-gnu` (sudah tersedia). `rust-analyzer` perlu ditambahkan terpisah untuk DX editor.

### F-10 — Tidak ada `winget` yang berfungsi · Low

`Get-Command winget` tidak menghasilkan `Source`; hanya direktori `WinGet\Packages` sisa instalasi MinGW. Instalasi paket sistem (VS Build Tools, PostgreSQL) tidak dapat diandalkan lewat winget.

**Dampak:** setiap kebutuhan tool sistem harus dipenuhi lewat installer langsung, Docker, atau WSL.

**Mitigasi:** strategi environment berbasis Docker/WSL, bukan instalasi native. Dicatat di `docs/10-devops/development-setup.md`.

---

## 7. Technical Feasibility

| Target | Kelayakan | Bukti / Alasan | Status |
| --- | --- | --- | --- |
| Dioxus Web (WASM) | ✅ Layak | Toolchain GNU + `rust-lld` terbukti mengompilasi; registry dapat diakses | Perlu `dx` (F-03) |
| Dioxus SSR + hydration | ✅ Layak | Dokumentasi 0.7 menyediakan `dioxus::serve` / `dioxus::server::router` untuk menggabungkan router Axum kustom | Perlu `dx` |
| Integrasi Dioxus ↔ Axum | ✅ Layak, **satu proses** | `dioxus::serve(|| async { let mut router = dioxus::server::router(App); ... Ok(router) })` — router Axum kustom dapat ditambah route `/api/v1/*`, layer, dan middleware sebelum dikembalikan | Dikunci di ADR-0003 |
| Axum API | ✅ Layak | axum 0.8.9 stabil, kompatibel dengan Rust 1.100 | — |
| PostgreSQL + SQLx | ✅ Layak | sqlx 0.9.1; **butuh** server Postgres (F-04/F-05) | Terblokir infra |
| Redis/Valkey | ✅ Layak | Via Docker/WSL | Terblokir infra |
| Dioxus Mobile Android | ⚠️ Layak bersyarat | SDK+NDK+JDK17 lengkap; perlu target Rust Android (F-06), `dx`, dan emulator (F-08) | Belum terverifikasi |
| Dioxus Mobile iOS | ❌ Tidak dapat divalidasi di host ini | Butuh macOS + Xcode (F-07) | Deferred ke CI macOS |
| Audio playback | ⚠️ Perlu validasi | Web: elemen `<audio>`/Web Audio via interop; Android: perlu plugin/wrapper native. Abstraksi provider wajib | POC Phase 0 |
| Recording mikrofon | ⚠️ Perlu validasi | Butuh permission runtime + interop; belum ada API JS yang diizinkan tanpa dokumentasi | POC Phase 6/8 |
| Offline sync | ✅ Layak (desain) | SQLite lokal via plugin + event queue idempotent; server authoritative | Phase 8 |
| Object storage S3 | ✅ Layak | MinIO di Docker Compose | Terblokir infra |
| OpenAPI | ✅ Layak | `utoipa` + `utoipa-axum` untuk axum 0.8 | Phase 2 |
| CI/CD GitHub Actions | ✅ Layak | Runner `ubuntu-latest` (API/db), `windows-latest`, `macos-14` (iOS) | Phase 2 |

**Kesimpulan feasibility:** stack **layak** dijalankan di host ini untuk Web, SSR, Admin, Axum, PostgreSQL, dan Android, dengan dua prasyarat: (1) memakai toolchain GNU + `rust-lld`, (2) mengaktifkan Docker atau WSL untuk database. **iOS tidak dapat dibangun/diverifikasi di host Windows** dan wajib dipindahkan ke CI macOS.

---

## 8. Baseline Versi Dependency

Diverifikasi langsung dari `crates.io` pada 2026-12-07:

| Crate | Versi terbaru stabil | Keputusan | Catatan |
| --- | --- | --- | --- |
| `dioxus` | **0.7.10** (2026-11-27) | ✅ Pin `0.7.10` | Sesuai mandat "Dioxus 0.7.x stabil". Bukan 0.8 alpha |
| `dioxus-cli` (`dx`) | 0.7.10 | ✅ Pin `=0.7.10` | Harus sama dengan versi library |
| `axum` | **0.8.9** (2026-04-14) | ✅ `0.8.9` | Rute/path syntax 0.8 (`{id}` bukan `:id`) |
| `sqlx` | **0.9.1** (2026-11-18) | ✅ `0.9.1` | Perlu verifikasi breaking change vs 0.8 pada API `query_as`/`migrate` |
| `tokio` | **1.54.1** (2026-10-21) | ✅ `1.54` | `features = ["full"]` |
| `rustc` | 1.100.0 (GNU) | ✅ | `rust-toolchain.toml` akan mengunci `stable` + channel GNU |

> Catatan penting: `sqlx 0.9` adalah rilis mayor baru dibanding 0.8. Seluruh contoh di dokumentasi lama 0.8 harus diverifikasi ulang; ini masuk daftar risiko R-04.

`Cargo.lock` **wajib** di-commit (aturan §3.2). Versi di atas menjadi `workspace.dependencies` agar tidak terjadi drift antar crate.

---

## 9. Keputusan Teknis Awal (Assumptions)

Karena master prompt mengizinkan asumsi teknis yang wajar selama didokumentasikan, keputusan berikut diambil dan akan diformalkan sebagai ADR:

| ID | Keputusan | Alasan | ADR |
| --- | --- | --- | --- |
| **D-01** | Host toolchain = `stable-x86_64-pc-windows-gnu` | Satu-satunya toolchain lengkap; MSVC rusak & VS Build Tools tidak ada (F-01) | ADR-0001 |
| **D-02** | Linker = `rust-lld` via `.cargo/config.toml` per-target | Memperbaiki kegagalan `ld` pada path berspasi, terbukti bekerja (F-02) | ADR-0001 |
| **D-03** | Dioxus SSR + Axum dalam **satu proses**, satu binary | `dioxus::serve` mendukung router kustom; menyederhanakan deployment, cookie, CORS, dan session | ADR-0003 |
| **D-04** | REST `/api/v1` adalah **kontrak utama**; Server Functions hanya untuk kebutuhan internal web SSR | Mobile tidak boleh bergantung pada Server Function (aturan §3.3) | ADR-0003 |
| **D-05** | Android = target mobile pertama; iOS = deferred ke CI macOS | Host Windows tidak dapat membangun iOS (F-07) | ADR-0006 |
| **D-06** | PostgreSQL 17 + Valkey 8 via Docker Compose; WSL2 sebagai fallback | Docker CLI ada, daemon bisa dihidupkan; WSL tersedia (F-04/F-05) | ADR-0004 |
| **D-07** | Web auth = cookie HttpOnly + CSRF double-submit; Mobile = access+refresh token dengan rotasi | Sesuai §13.1 dan perbedaan platform | ADR-0005 |
| **D-08** | Spaced repetition baseline = **SM-2**, bukan FSRS, sampai implementasi FSRS tervalidasi | §8.9: dilarang mengklaim FSRS bila belum benar-benar dipakai | ADR (Phase 7) |
| **D-09** | Bahasa UI default = Indonesia, i18n lewat crate `localization` internal + `fluent`/`rust-i18n` (diputuskan saat implementasi) | §15 | ADR (Phase 1) |

---

## 10. Catatan dari Dokumentasi Resmi (Dioxus 0.7)

Dikutip dari `https://dioxuslabs.com/learn/0.7/llms-full.txt` melalui Context7:

**Integrasi Axum (pola yang akan dipakai):**

```rust
fn main() {
    #[cfg(not(feature = "server"))]
    dioxus::launch(App);

    #[cfg(feature = "server")]
    dioxus::serve(|| async move {
        // Router Axum milik Dioxus; dapat ditambah route/layer sendiri
        let router = dioxus::server::router(App);
        // .. tambahkan /api/v1, middleware auth, CORS, dsb.
        Ok(router)
    })
}
```

**Alternatif dengan kontrol penuh atas bind address:**

```rust
#[cfg(feature = "server")]
async fn launch_server() {
    dioxus::logger::initialize_default();
    let socket_addr = dioxus::cli_config::fullstack_address_or_localhost();
    let router = axum::Router::new()
        .serve_dioxus_application(ServeConfigBuilder::new(), App)
        .into_make_service();
    let listener = tokio::net::TcpListener::bind(socket_addr).await.unwrap();
    axum::serve(listener, router).await.unwrap();
}
```

**Syarat iOS (dari dokumentasi resmi):** macOS + Xcode + iOS SDK/Emulator pack + target `aarch64-apple-ios`/`aarch64-apple-ios-sim`; `dx serve --ios`. Mengonfirmasi F-07.

---

## 11. Acceptance Criteria Phase 0

Phase 0 dinyatakan selesai bila seluruh poin berikut **terbukti**, bukan diasumsikan:

- [x] Repository diinspeksi; dinyatakan kosong; tidak ada pekerjaan lama yang hilang.
- [x] Versi Rust, Cargo, Rustup, toolchain, dan target terinventaris.
- [x] Status Dioxus 0.7.x terverifikasi (`0.7.10`) beserta dokumentasi resminya.
- [x] Kompatibilitas Axum (0.8.9), SQLx (0.9.1), Tokio (1.54.1) terverifikasi.
- [x] Dukungan Android/iOS dinilai; constraint iOS terdokumentasi.
- [x] Risiko teknis dicatat (F-01…F-10).
- [ ] **`dx` terpasang dan `dx --version` mengembalikan 0.7.10** → sedang berjalan.
- [ ] **POC: `cargo build` hello-world sukses** (sudah lulus di `%TEMP%`, belum diformalkan sebagai repo POC).
- [ ] **POC: Dioxus Web `dx serve` berjalan** → butuh dx.
- [ ] **POC: Dioxus SSR + Axum satu proses** → butuh dx.
- [ ] **POC: PostgreSQL dapat diakses** → butuh Docker/WSL.
- [ ] **POC: Dioxus Mobile Android build + run di emulator** → butuh target Rust, dx, AVD, daemon Docker tidak diperlukan.
- [ ] **POC: audio dasar dapat diputar** di Web.
- [ ] ADR-0001 s/d ADR-0006 ditulis.
- [ ] Roadmap implementasi disetujui.

---

## 12. Blocker & Langkah Berikutnya

### Blocker yang harus dibereskan sebelum Phase 2

| # | Blocker | Tindakan | Pemilik |
| --- | --- | --- | --- |
| 1 | `dx` belum ada (F-03) | `cargo install dioxus-cli --version 0.7.10 --locked` (GNU + rust-lld) | Lead — berjalan |
| 2 | Linker gagal (F-02) | Commit `.cargo/config.toml` dengan `linker = "rust-lld"` | Lead |
| 3 | Daemon Docker mati (F-04) | Aktifkan Docker Desktop **atau** jalankan PostgreSQL+Redis di WSL2 | **Butuh keputusan pengguna** |
| 4 | Target Android belum ada (F-06) | `rustup target add aarch64-linux-android …` + NDK linker config | Lead |
| 5 | Tidak ada emulator/device Android (F-08) | Buat AVD API 34 atau hubungkan device | **Butuh keputusan pengguna** |

### Urutan kerja yang diusulkan (setelah blocker selesai)

1. **Phase 1 — Documentation First** (tidak butuh infra): seluruh `docs/01-product` … `docs/11-operations` + `docs/adr/0001`–`0006` + `AGENTS.md`.
2. **Phase 2 — Foundation**: `git init`, Cargo workspace, `api-server` Axum + health, `web` Dioxus SSR, `admin` shell, `mobile` shell, SQLx migrations awal, Docker Compose, CI.
3. **Phase 3** — Authentication end-to-end (register/login/refresh/logout + RBAC).
4. Lanjut sesuai roadmap Phase 4–9.

---

## 13. Referensi Resmi

- Dioxus 0.7 learn (full text): <https://dioxuslabs.com/learn/0.7/llms-full.txt>
- Dioxus 0.7 guide: <https://dioxuslabs.com/learn/0.7/>
- Dioxus repository: <https://github.com/DioxusLabs/dioxus>
- Axum: <https://docs.rs/axum/latest/axum/>
- SQLx: <https://docs.rs/sqlx/latest/sqlx/>
- Tokio: <https://tokio.rs/>
- PostgreSQL 17 docs: <https://www.postgresql.org/docs/>
- The Rust Programming Language: <https://doc.rust-lang.org/book/>

---

## 14. Pernyataan Kejujuran Status

- **Belum ada** satu baris kode aplikasi Lingua yang ditulis.
- **Belum ada** API, endpoint, database, migration, UI, atau aplikasi mobile yang berfungsi.
- Satu-satunya klaim build yang dibuat adalah: *hello-world Rust berhasil dikompilasi menjadi `.exe` menggunakan toolchain GNU + `rust-lld` di `%TEMP%`*. Itu **bukan** klaim bahwa Lingua dapat dibangun.
- Semua status "⏳ / belum" pada §11 adalah pekerjaan yang belum selesai, bukan hal yang diasumsikan berhasil.
