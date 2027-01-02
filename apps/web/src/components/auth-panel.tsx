import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Flame,
  Languages,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Mascot } from "@/components/mascot";

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Penilaian yang jujur",
    description: "Setiap jawaban diperiksa dengan teliti, jadi skormu selalu adil.",
  },
  {
    icon: Flame,
    title: "Poin & hari beruntun tersimpan",
    description: "Progres tiap pelajaran tercatat di akunmu.",
  },
  {
    icon: Languages,
    title: "Semua progres di satu tempat",
    description: "Lanjutkan kursus dan lihat ringkasan belajarmu.",
  },
];

const MOBILE_BADGES = [
  { icon: ShieldCheck, label: "Dinilai adil" },
  { icon: Flame, label: "Poin & hari beruntun" },
  { icon: Languages, label: "Bahasa Indonesia" },
];

export function AuthPanel({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-10 md:px-8 lg:grid-cols-[1fr_0.95fr] lg:gap-14 lg:py-16">
      <section className="mx-auto w-full max-w-md min-w-0 animate-rise">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-ink-soft transition-colors hover:text-grape focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
        >
          <ArrowLeft className="size-4" />
          Kembali ke beranda
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
            <Sparkles className="size-3.5 text-grape" />
            Akun Lingua
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1.5 text-[11px] font-extrabold text-ink">
            <ShieldCheck className="size-3.5" />
            Progres tersimpan
          </span>
        </div>
        <h1 className="mt-5 font-display text-5xl leading-[0.95] font-extrabold tracking-[-0.02em] text-ink sm:text-6xl">
          {title}
        </h1>
        <p className="mt-4 max-w-sm text-pretty leading-relaxed text-ink-soft">
          {description}
        </p>

        <div className="clay-card mt-7 rounded-[2rem] bg-white p-5 sm:p-7">
          {children}
        </div>

        {footer ? (
          <div className="mt-5 text-center text-sm font-medium text-ink-soft sm:text-left">
            {footer}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-center gap-2 lg:hidden">
          {MOBILE_BADGES.map((badge) => {
            const Icon = badge.icon;
            return (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-bold text-ink-soft"
              >
                <Icon className="size-3.5 text-grape" />
                {badge.label}
              </span>
            );
          })}
        </div>
      </section>

      <aside className="relative hidden min-h-[620px] flex-col justify-between overflow-hidden rounded-[2.5rem] bg-grape p-9 text-white shadow-[0_10px_0_0_#312e81,0_44px_70px_-36px_rgba(79,70,229,0.6)] lg:flex">
        <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 size-44 rounded-full bg-sun"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 -left-16 size-44 rounded-full bg-lime"
        />

        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-extrabold text-lime">
              <Sparkles className="size-3.5" />
              Belajar bahasa, rasanya kayak main
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/85">
              <ShieldCheck className="size-3.5 text-sun" />
              Dinilai adil
            </span>
          </div>
          <h2 className="mt-5 max-w-sm font-display text-4xl leading-[0.98] font-extrabold xl:text-5xl">
            Satu akun untuk semua progres belajarmu.
          </h2>
        </div>

        <div className="relative my-6 flex items-center gap-3">
          <div aria-hidden="true" className="grid flex-1 gap-2.5">
            <div className="animate-float w-[92%] rotate-1 rounded-3xl border-2 border-line bg-white p-3.5 text-ink shadow-[0_5px_0_0_rgba(31,27,78,0.25)]">
              <p className="font-display text-2xl leading-none font-extrabold" lang="ja">
                こんにちは
              </p>
              <p className="mt-1.5 text-[11px] font-bold text-ink-soft">
                Konnichiwa · Halo
              </p>
            </div>
            <div className="animate-float-slow ml-auto w-[88%] -rotate-2 rounded-3xl border-2 border-ink/10 bg-sun p-3.5 text-ink shadow-[0_5px_0_0_#d9a300]">
              <p className="font-display text-2xl leading-none font-extrabold" lang="ko">
                안녕하세요
              </p>
              <p className="mt-1.5 text-[11px] font-bold text-ink/70">
                Annyeonghaseyo · Halo
              </p>
            </div>
            <div className="animate-float w-[78%] rotate-1 rounded-3xl border-2 border-ink/10 bg-lime p-3.5 text-ink shadow-[0_5px_0_0_#86ad13]">
              <p className="font-display text-2xl leading-none font-extrabold">
                Halo!
              </p>
              <p className="mt-1.5 text-[11px] font-bold text-ink/70">
                Bahasa Indonesia
              </p>
            </div>
          </div>
          <Mascot className="w-36 shrink-0 rotate-3 xl:w-44" />
        </div>

        <ul className="relative space-y-2.5">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <li key={benefit.title} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-lime">
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-extrabold text-white">
                    {benefit.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-white/70">
                    {benefit.description}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </aside>
    </main>
  );
}
