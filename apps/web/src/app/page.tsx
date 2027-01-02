import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Globe2,
  ListChecks,
  LogIn,
  PenLine,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { DecorativeDoodles } from "@/components/decorative-doodles";
import { ExerciseShowcase } from "@/components/exercise-showcase";
import { FaqSection } from "@/components/faq-section";
import { FeaturedCourses } from "@/components/featured-courses";
import { GreetingMarquee } from "@/components/greeting-marquee";
import { HeroVisual } from "@/components/hero-visual";
import { LandingCta } from "@/components/landing-cta";
import { LandingFeatures } from "@/components/landing-features";
import { LandingStats } from "@/components/landing-stats";
import { LandingSteps } from "@/components/landing-steps";
import { LanguageShowcase } from "@/components/language-showcase";
import { MascotScene } from "@/components/mascot-scene";
import { Reveal } from "@/components/reveal";

const HIGHLIGHTS = [
  "Penilaian yang jujur",
  "Poin & hari beruntun tersimpan",
  "Mulai dari satu pelajaran",
  "Bisa dari ponsel",
];

const SLOW_LEARNING_POINTS = [
  {
    icon: Clock,
    title: "Belajar singkat",
    description:
      "Satu pelajaran bisa diselesaikan dalam sekali duduk, tanpa harus menyiapkan waktu berjam-jam.",
    tile: "bg-sky-soft text-[#075985] border-[#bfe8ff]",
  },
  {
    icon: CheckCircle2,
    title: "Umpan balik jelas",
    description:
      "Skor, jawaban benar, dan poin langsung terlihat setelah kamu menjawab.",
    tile: "bg-[#effdf3] text-[#15803d] border-[#c9f5d3]",
  },
  {
    icon: RotateCcw,
    title: "Bisa diulang",
    description:
      "Kalau belum lulus, ulangi pelajaran yang sama tanpa kehilangan progres yang sudah tercatat.",
    tile: "bg-grape-soft text-grape border-grape/15",
  },
];

export default function HomePage() {
  return (
    <main className="flex-1 overflow-x-clip">
      {/* Hero */}
      <section className="relative">
        <DecorativeDoodles />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-12 md:px-8 md:pt-16 md:pb-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
          <div className="max-w-2xl animate-rise">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-4 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
                <span className="size-2 rounded-full bg-lime-deep" />
                Latihan singkat, progres yang kelihatan
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1.5 text-[11px] font-extrabold text-grape-deep">
                <Sparkles className="size-3.5" />
                Bahasa Indonesia
              </span>
            </div>

            <h1 className="isolate mt-6 font-display text-[clamp(2.2rem,10vw,4.8rem)] leading-[0.96] font-extrabold tracking-[-0.025em] text-ink lg:text-[3.3rem] xl:text-[3.75rem]">
              Belajar bahasa,
              <br />
              rasanya kayak{" "}
              <span className="relative inline-block text-grape">
                main.
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.04em] bottom-[0.05em] -z-10 h-[0.24em] -rotate-1 rounded-full bg-lime"
                />
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-pretty text-base leading-relaxed text-ink-soft sm:text-lg">
              Pilih kursus, jawab latihan singkat, dan kumpulkan poin sambil
              menjaga semangat belajar tiap hari. Semua progresmu tercatat rapi
              di satu tempat.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink
                href="/catalog"
                size="lg"
                className="rounded-2xl px-6 text-base"
              >
                Jelajahi kursus
                <ArrowUpRight className="size-5" />
              </ButtonLink>
              <ButtonLink
                href="/login"
                variant="secondary"
                size="lg"
                className="rounded-2xl border-2 border-line bg-white px-6 text-base text-ink"
              >
                <LogIn className="size-4.5 text-grape" />
                Masuk ke akun
              </ButtonLink>
            </div>

            <Link
              href="#cara-kerja"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full px-1 text-sm font-bold text-grape underline-offset-4 transition-colors hover:text-grape-deep hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
            >
              <ListChecks className="size-4" />
              Lihat cara kerjanya
              <ArrowDown className="size-4" />
            </Link>

            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-sm font-semibold text-ink-soft">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <span className="flex size-5 items-center justify-center rounded-full bg-lime text-ink">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HeroVisual />
        </div>
      </section>

      {/* Real catalog counters */}
      <section
        aria-label="Ringkasan Lingua"
        className="mx-auto max-w-6xl px-4 pb-10 md:px-8 md:pb-14"
      >
        <LandingStats />
      </section>

      {/* Greeting ribbon */}
      <GreetingMarquee />

      {/* Bento features */}
      <Reveal className="pt-8 md:pt-12">
        <LandingFeatures />
      </Reveal>

      {/* Slow and steady illustration band */}
      <section className="mx-auto max-w-6xl px-4 pb-16 md:px-8 md:pb-24">
        <div className="clay-card relative overflow-hidden rounded-[2.5rem] bg-white px-5 py-10 sm:px-10 md:py-12">
          <div
            aria-hidden="true"
            className="bg-dot-grid pointer-events-none absolute top-0 right-0 h-40 w-64 text-grape/10"
          />
          <div className="relative grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
            <MascotScene />
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-lime/60 px-3.5 py-1.5 text-xs font-extrabold text-ink">
                <Sparkles className="size-3.5" />
                Belajar pelan-pelan
              </span>
              <h2 className="mt-4 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
                Pelan-pelan, yang penting{" "}
                <span className="text-grape">jalan terus.</span>
              </h2>
              <p className="mt-4 max-w-xl text-pretty leading-relaxed text-ink-soft">
                Tidak semua orang punya waktu berjam-jam. Lingua dirancang untuk
                belajar singkat: pilih pelajaran, jawab soal, lihat hasilnya,
                lalu kembali lagi saat kamu siap.
              </p>

              <ul className="mt-6 grid gap-3">
                {SLOW_LEARNING_POINTS.map((point) => {
                  const Icon = point.icon;
                  return (
                    <li
                      key={point.title}
                      className="flex items-start gap-3.5 rounded-2xl border-2 border-line/80 bg-paper/60 p-3.5"
                    >
                      <span
                        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 ${point.tile}`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <div>
                        <p className="font-display text-xl leading-tight font-extrabold text-ink">
                          {point.title}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                          {point.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <ButtonLink href="/catalog" className="rounded-2xl px-5">
                  Cari kursus pertamamu
                  <ArrowRight className="size-4" />
                </ButtonLink>
                <span className="text-xs font-bold text-ink-soft">
                  Sudah punya akun?{" "}
                  <Link
                    href="/login"
                    className="font-extrabold text-grape underline-offset-4 hover:underline"
                  >
                    Masuk di sini
                  </Link>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Languages */}
      <Reveal>
        <section
          id="bahasa"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 md:px-8 md:pb-24"
        >
          <div className="mb-8 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
              <Globe2 className="size-3.5 text-grape" />
              Bahasa tersedia
            </span>
            <h2 className="mt-4 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
              Pilih bahasa, mulai dari{" "}
              <span className="text-grape">salam pertama.</span>
            </h2>
            <p className="mt-4 text-pretty leading-relaxed text-ink-soft">
              Setiap bahasa punya halaman katalognya sendiri — lengkap dengan
              aksara asli, jumlah kursus, dan pelajaran yang sudah terbit.
            </p>
          </div>
          <LanguageShowcase />
        </section>
      </Reveal>

      {/* Exercise formats */}
      <Reveal>
        <section
          id="latihan"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 md:px-8 md:pb-24"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
                <PenLine className="size-3.5 text-grape" />
                Jenis latihan
              </span>
              <h2 className="mt-4 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
                Latihan yang bikin ingat,{" "}
                <span className="text-grape">bukan bikin bosan.</span>
              </h2>
              <p className="mt-4 text-pretty leading-relaxed text-ink-soft">
                Ada delapan jenis latihan di pelajaran. Setiap jawaban
                diperiksa dengan teliti, sedangkan latihan ucapan dicatat
                sebagai bagian dari proses belajar.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-grape-soft px-3.5 py-1.5 text-xs font-extrabold text-grape-deep">
              <ListChecks className="size-3.5" />8 format latihan
            </span>
          </div>
          <ExerciseShowcase />
        </section>
      </Reveal>

      {/* Steps */}
      <Reveal>
        <LandingSteps />
      </Reveal>

      {/* Courses */}
      <Reveal>
        <section
          id="kursus"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 md:px-8 md:py-24"
        >
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
                <BookOpen className="size-3.5 text-grape" />
                Kursus terbit
              </span>
              <h2 className="mt-4 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
                Kursus yang bisa{" "}
                <span className="text-grape">kamu mulai.</span>
              </h2>
              <p className="mt-3 max-w-xl text-pretty leading-relaxed text-ink-soft">
                Kelas terbit dari katalog Lingua — pilih bahasa yang membuatmu
                penasaran, lalu mulai pelajaran pertama.
              </p>
            </div>
            <ButtonLink
              href="/catalog"
              variant="secondary"
              className="rounded-full border-2 border-line bg-white px-5 text-ink"
            >
              Lihat semua
              <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
          <FeaturedCourses />
        </section>
      </Reveal>

      {/* FAQ */}
      <Reveal>
        <FaqSection />
      </Reveal>

      {/* CTA */}
      <Reveal>
        <LandingCta />
      </Reveal>
    </main>
  );
}
