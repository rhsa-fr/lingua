import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  ListChecks,
  PenLine,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { cn } from "@/lib/utils";

const STEPS: {
  icon: LucideIcon;
  title: string;
  description: string;
  chips: string[];
  tile: string;
  number: string;
}[] = [
  {
    icon: BookOpen,
    title: "Pilih bahasa dan kursus",
    description:
      "Mulai dari bahasa yang membuatmu penasaran. Setiap kursus disusun per unit dengan pelajaran singkat.",
    chips: ["Katalog per bahasa", "Detail unit & pelajaran"],
    tile: "bg-grape-soft text-grape border-grape/15",
    number: "01",
  },
  {
    icon: PenLine,
    title: "Kerjakan latihan singkat",
    description:
      "Jawab pilihan ganda atau ketik jawabanmu. Setiap jawaban diperiksa dengan cara yang sama agar hasilnya adil.",
    chips: ["Pilihan ganda & isian", "Dinilai adil"],
    tile: "bg-coral-soft text-coral-deep border-[#ffd2c4]",
    number: "02",
  },
  {
    icon: TrendingUp,
    title: "Lihat progresmu naik",
    description:
      "Pelajaran yang selesai menambah poin, menjaga hari beruntun, dan memperbarui progres kursusmu.",
    chips: ["Poin & level", "Hari beruntun"],
    tile: "bg-sky-soft text-[#075985] border-[#bfe8ff]",
    number: "03",
  },
];

const JOURNEY: { icon: LucideIcon; label: string; hint: string }[] = [
  { icon: Compass, label: "Pilih kursus", hint: "Katalog" },
  { icon: UserPlus, label: "Ikuti kursus", hint: "Sekali klik" },
  { icon: PenLine, label: "Jawab soal", hint: "Per pelajaran" },
  { icon: ShieldCheck, label: "Dinilai adil", hint: "Skor & poin" },
  { icon: TrendingUp, label: "Progres naik", hint: "Halaman progres" },
];

export function LandingSteps() {
  return (
    <section
      id="cara-kerja"
      className="scroll-mt-24 border-y-2 border-line/70 bg-white/60"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
              <ListChecks className="size-3.5 text-grape" />
              Cara kerja
            </span>
            <h2 className="mt-4 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
              Tiga langkah, mulai{" "}
              <span className="text-grape">hari ini.</span>
            </h2>
            <p className="mt-4 text-pretty leading-relaxed text-ink-soft">
              Tidak perlu waktu belajar yang panjang. Satu pelajaran singkat
              sudah cukup untuk memulai kebiasaan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1.5 text-xs font-extrabold text-ink">
              <Check className="size-3.5" />
              Pelajaran singkat
            </span>
            <ButtonLink
              href="/catalog"
              variant="secondary"
              className="rounded-full border-2 border-line bg-white px-5 text-ink"
            >
              Lihat katalog
              <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
        </div>

        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                className="clay-card clay-hover relative flex flex-col rounded-[2rem] bg-white p-6"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-5 right-6 font-display text-5xl leading-none font-extrabold text-grape/15"
                >
                  {step.number}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex size-13 items-center justify-center rounded-2xl border-2 shadow-[0_4px_0_0_rgba(31,27,78,0.08)]",
                      step.tile,
                    )}
                  >
                    <Icon className="size-6" />
                  </span>
                </div>
                <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-extrabold text-ink-soft">
                  Langkah {step.number}
                </span>
                <h3 className="mt-3 font-display text-2xl leading-tight font-extrabold text-ink">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
                  {step.description}
                </p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {step.chips.map((chip) => (
                    <li
                      key={chip}
                      className="inline-flex items-center gap-1 rounded-full bg-grape-soft px-2.5 py-1 text-[11px] font-bold text-grape-deep"
                    >
                      <Check className="size-3" strokeWidth={3} />
                      {chip}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>

        <div className="clay-card mt-6 rounded-[2rem] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 font-display text-xl leading-none font-extrabold text-ink">
              <span className="flex size-8 items-center justify-center rounded-xl border-2 border-line bg-paper text-grape">
                <ListChecks className="size-4" />
              </span>
              Sekali belajar, alurnya sesederhana ini
            </p>
            <span className="rounded-full bg-grape-soft px-3 py-1 text-[11px] font-extrabold text-grape-deep">
              5 titik penting
            </span>
          </div>
          <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {JOURNEY.map((node, index) => {
              const Icon = node.icon;
              return (
                <li
                  key={node.label}
                  className="relative flex items-center gap-3 rounded-2xl border-2 border-line/80 bg-paper/60 px-3 py-3"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-white bg-white text-grape shadow-[0_3px_0_0_#e6e1f9]">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold text-ink">
                      {node.label}
                    </span>
                    <span className="block text-[11px] font-semibold text-ink-soft">
                      {node.hint}
                    </span>
                  </span>
                  {index < JOURNEY.length - 1 ? (
                    <ArrowRight
                      aria-hidden="true"
                      className="absolute top-1/2 -right-3 z-10 hidden size-4 -translate-y-1/2 text-grape/50 sm:block"
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
