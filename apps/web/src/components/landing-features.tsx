import {
  BookOpen,
  Check,
  Flame,
  ListChecks,
  PenLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Card } from "@heroui/react";
import { cn } from "@/lib/utils";

const DAY_TICKS = ["S", "S", "R", "K", "J", "S", "M"];

function MicroChip({
  children,
  tone = "light",
}: {
  children: React.ReactNode;
  tone?: "light" | "dark" | "sun";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold",
        tone === "light" && "bg-paper text-ink-soft",
        tone === "dark" && "bg-ink/10 text-ink/80",
        tone === "sun" && "bg-white/70 text-ink/80",
      )}
    >
      {children}
    </span>
  );
}

export function LandingFeatures() {
  return (
    <section
      id="fitur"
      className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 md:px-8 md:pb-24"
    >
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
          <Sparkles className="size-3.5 text-grape" />
          Kenapa Lingua
        </span>
        <h2 className="mt-5 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
          Kenapa belajar di Lingua terasa{" "}
          <span className="text-grape">beda?</span>
        </h2>
        <p className="mt-4 text-pretty leading-relaxed text-ink-soft">
          Tanpa ribet, tanpa tebak-tebakan. Fokus ke satu hal: bikin kamu
          konsisten belajar setiap hari.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <MicroChip>
            <ShieldCheck className="size-3.5 text-grape" />
            Server-authoritative
          </MicroChip>
          <MicroChip>
            <Flame className="size-3.5 text-coral-deep" />
            Streak harian
          </MicroChip>
          <MicroChip>
            <TrendingUp className="size-3.5 text-grape" />
            Progres kelihatan
          </MicroChip>
        </div>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-6">
        <Card className="clay-card relative overflow-hidden rounded-[2rem] bg-grape p-6 text-white sm:p-8 md:col-span-4">
          <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-12 size-44 rounded-full bg-sun/90"
          />
          <div className="relative flex h-full flex-col justify-between gap-8">
            <div className="max-w-md">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-white/20 bg-white/15 text-lime">
                  <ShieldCheck className="size-6" />
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-lime">
                  Penilaian di server
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white/80">
                  Skor konsisten
                </span>
              </div>
              <h3 className="mt-5 font-display text-3xl leading-none font-extrabold sm:text-4xl">
                Penilaian jujur di server.
              </h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/80">
                Jawabanmu dinilai backend Lingua, bukan ditebak di browser. XP,
                skor, dan progres selalu konsisten.
              </p>
            </div>

            <div aria-hidden="true" className="grid max-w-md gap-2.5 text-ink">
              <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_4px_0_0_rgba(31,27,78,0.2)]">
                <span className="flex size-7 items-center justify-center rounded-full bg-[#16a34a] text-white">
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <span className="text-sm font-bold">Halo / Selamat siang</span>
                <span className="ml-auto rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold">
                  Benar
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white/90 px-4 py-3 text-ink shadow-[0_4px_0_0_rgba(31,27,78,0.18)]">
                <span className="flex size-7 items-center justify-center rounded-full bg-grape-soft text-xs font-bold text-ink-soft">
                  B
                </span>
                <span className="text-sm font-semibold">Terima kasih</span>
                <span className="ml-auto rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-[#be123c]">
                  Coba lagi
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="clay-card clay-hover relative overflow-hidden rounded-[2rem] bg-lime p-6 text-ink md:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -bottom-10 size-36 rounded-full bg-white/35"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-ink/10 bg-ink text-lime">
              <Flame className="size-6" />
            </span>
            <span className="rounded-full bg-white/60 px-3 py-1 text-[11px] font-extrabold text-ink/75">
              Harian
            </span>
          </div>
          <h3 className="relative mt-5 font-display text-3xl leading-none font-extrabold">
            Streak harian yang kelihatan.
          </h3>
          <p className="relative mt-3 text-sm leading-relaxed text-ink/75">
            Setiap pelajaran yang lulus menjaga ritme belajarmu tetap hidup.
          </p>
          <div
            aria-hidden="true"
            className="relative mt-5 flex items-center gap-1.5"
          >
            {DAY_TICKS.map((day, index) => (
              <span
                key={index}
                className={cn(
                  "flex size-8 items-center justify-center rounded-xl border-2 text-[11px] font-extrabold",
                  index < 4
                    ? "border-ink/10 bg-ink text-lime"
                    : "border-ink/10 bg-white/55 text-ink/55",
                )}
              >
                {day}
              </span>
            ))}
          </div>
          <div className="relative mt-5 inline-flex items-center gap-2 rounded-full border-2 border-ink/10 bg-white/70 px-3.5 py-1.5 text-xs font-extrabold">
            <Flame className="size-3.5" />
            Terus bertumbuh setiap hari
          </div>
        </Card>

        <Card className="clay-card clay-hover rounded-[2rem] bg-white p-6 md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-[#cfe9ff] bg-sky-soft text-[#075985]">
              <Target className="size-6" />
            </span>
            <span className="rounded-full bg-sky-soft px-3 py-1 text-[11px] font-extrabold text-[#075985]">
              Target harian
            </span>
          </div>
          <h3 className="mt-5 font-display text-2xl leading-none font-extrabold text-ink">
            Target XP harian.
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
            Tetapkan ritme kecil yang bisa kamu capai tiap hari, lalu lihat
            progresnya di dashboard.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <MicroChip>
              <Target className="size-3.5 text-[#075985]" />
              Pantau di dashboard
            </MicroChip>
            <MicroChip>
              <TrendingUp className="size-3.5 text-grape" />
              Level naik
            </MicroChip>
          </div>
        </Card>

        <Card className="clay-card clay-hover rounded-[2rem] bg-sun p-6 text-ink md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-ink/10 bg-white text-ink">
              <PenLine className="size-6" />
            </span>
            <span className="rounded-full bg-white/60 px-3 py-1 text-[11px] font-extrabold text-ink/75">
              Bervariasi
            </span>
          </div>
          <h3 className="mt-5 font-display text-2xl leading-none font-extrabold">
            Pilihan ganda &amp; isian singkat.
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-ink/75">
            Latih pemahamanmu lewat soal yang ringan dikerjakan, bukan halaman
            teori yang bikin bosan.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <MicroChip tone="sun">Pilihan ganda</MicroChip>
            <MicroChip tone="sun">Isian singkat</MicroChip>
            <MicroChip tone="sun">Susun kalimat</MicroChip>
          </div>
        </Card>

        <Card className="clay-card clay-hover rounded-[2rem] bg-white p-6 md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-grape/15 bg-grape-soft text-grape">
              <BookOpen className="size-6" />
            </span>
            <span className="rounded-full bg-grape-soft px-3 py-1 text-[11px] font-extrabold text-grape-deep">
              Terstruktur
            </span>
          </div>
          <h3 className="mt-5 font-display text-2xl leading-none font-extrabold text-ink">
            Kursus tertata per unit.
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
            Setiap kursus punya unit dan pelajaran pendek yang jelas — mudah
            diikuti dari awal sampai akhir.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <MicroChip>Unit</MicroChip>
            <MicroChip>Pelajaran</MicroChip>
            <MicroChip>Latihan</MicroChip>
          </div>
        </Card>

        <Card className="clay-card clay-hover relative overflow-hidden rounded-[2rem] bg-[#eef8ff] p-6 md:col-span-3">
          <div
            aria-hidden="true"
            className="bg-dot-grid pointer-events-none absolute top-0 right-0 h-24 w-36 text-[#075985]/10"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-[#bfe8ff] bg-white text-[#075985]">
              <Smartphone className="size-6" />
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#075985]">
              Ramah ponsel
            </span>
          </div>
          <h3 className="relative mt-5 font-display text-2xl leading-none font-extrabold text-ink sm:text-3xl">
            Belajar dari HP tanpa ribet.
          </h3>
          <p className="relative mt-2.5 max-w-md text-sm leading-relaxed text-ink-soft">
            Tata letak menyesuaikan layar kecil, tombol sentuh besar, dan
            navigasi cepat di bagian bawah supaya kamu tetap bisa fokus
            menjawab soal.
          </p>
          <div className="relative mt-4 flex flex-wrap gap-1.5">
            <MicroChip>
              <Smartphone className="size-3.5 text-[#075985]" />
              Navigasi bawah
            </MicroChip>
            <MicroChip>
              <Check className="size-3.5 text-[#15803d]" />
              Tombol sentuh 44px
            </MicroChip>
            <MicroChip>320px ke atas</MicroChip>
          </div>
        </Card>

        <Card className="clay-card clay-hover relative overflow-hidden rounded-[2rem] bg-grape-soft p-6 md:col-span-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-12 size-40 rounded-full bg-white/45"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-white bg-white text-grape">
              <ListChecks className="size-6" />
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-grape-deep">
              Umpan balik
            </span>
          </div>
          <h3 className="relative mt-5 font-display text-2xl leading-none font-extrabold text-ink sm:text-3xl">
            Tahu salahnya di mana.
          </h3>
          <p className="relative mt-2.5 max-w-md text-sm leading-relaxed text-ink-soft">
            Setelah jawaban dikirim, lihat skor tiap soal, jawaban yang benar,
            dan status lulus. Pelajaran yang belum lulus bisa diulang kapan
            saja.
          </p>
          <div className="relative mt-4 flex flex-wrap gap-1.5">
            <MicroChip>
              <Check className="size-3.5 text-[#15803d]" />
              Kunci jawaban
            </MicroChip>
            <MicroChip>Skor per soal</MicroChip>
            <MicroChip>Ulangi kapan saja</MicroChip>
          </div>
        </Card>
      </div>
    </section>
  );
}
