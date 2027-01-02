"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check, Flame, Sparkles } from "lucide-react";

export function HeroVisual() {
  const reduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[540px] animate-rise-late select-none"
    >
      <div className="absolute inset-x-8 top-8 bottom-0 rotate-2 rounded-[2.75rem] bg-grape/15" />
      <div className="absolute inset-x-4 top-5 bottom-4 -rotate-2 rounded-[2.75rem] border-2 border-grape/15 bg-white/70" />

      <div className="relative rounded-[2.75rem] bg-grape p-4 shadow-[0_10px_0_0_#312e81,0_44px_70px_-34px_rgba(79,70,229,0.6)] sm:p-6">
        <div className="bg-dot-grid pointer-events-none absolute inset-0 rounded-[2.75rem] text-white/10" />
        <div className="pointer-events-none absolute -top-8 -right-7 size-32 rounded-full bg-sun" />
        <div className="pointer-events-none absolute -bottom-10 -left-7 size-36 rounded-full bg-lime/80" />

        <div className="relative flex items-center justify-between gap-3 px-1 pt-1">
          <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white">
            Pratinjau latihan
          </span>
          <span className="text-xs font-bold text-white/70">
            Bahasa Jepang · A1
          </span>
        </div>

        <motion.div
          className="relative mt-4 rounded-[2rem] bg-white p-5 text-ink shadow-[0_8px_0_0_rgba(31,27,78,0.22)] sm:p-6"
          animate={reduceMotion ? undefined : { rotate: [-1.1, 1.1, -1.1] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-ink-soft">
            <span className="size-2 rounded-full bg-grape" />
            Soal 1 dari 3
            <span className="ml-auto flex gap-1">
              <span className="h-2 w-6 rounded-full bg-grape" />
              <span className="h-2 w-6 rounded-full bg-grape-soft" />
              <span className="h-2 w-6 rounded-full bg-grape-soft" />
            </span>
          </div>

          <p className="mt-4 font-display text-[1.65rem] leading-tight font-extrabold sm:text-3xl">
            Apa arti{" "}
            <span className="text-grape" lang="ja">
              こんにちは
            </span>
            ?
          </p>

          <div className="mt-4 grid gap-2.5">
            <div className="flex items-center gap-3 rounded-2xl border-2 border-[#b8efc6] bg-[#effdf3] px-3.5 py-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#16a34a] text-white">
                <Check className="size-4" strokeWidth={3} />
              </span>
              <span className="text-sm font-bold">Halo / Selamat siang</span>
              <span className="ml-auto shrink-0 rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold text-ink">
                Benar!
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border-2 border-line bg-white px-3.5 py-3 opacity-75">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-line text-xs font-bold">
                B
              </span>
              <span className="text-sm font-semibold">Terima kasih</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl bg-grape-soft px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-grape-deep">
              <Sparkles className="size-3.5" />
              +10 poin
            </span>
            <span className="text-xs font-bold text-ink-soft">
              Penilaian adil
            </span>
          </div>
        </motion.div>

        <motion.div
          className="absolute -right-2 -bottom-7 rotate-3 rounded-2xl border-2 border-line bg-white px-4 py-3 text-ink shadow-[0_5px_0_0_#e6e1f9] sm:-right-5"
          animate={reduceMotion ? undefined : { y: [0, -9, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-coral-soft text-coral-deep">
              <Flame className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold text-ink-soft">
                Hari beruntun
              </p>
              <p className="font-display text-lg leading-none font-extrabold">
                Terjaga
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="absolute -bottom-6 -left-2 z-10 hidden w-max -rotate-2 rounded-2xl border-2 border-line bg-white px-3.5 py-2 text-center text-ink shadow-[0_5px_0_0_#e6e1f9] sm:block"
          animate={reduceMotion ? undefined : { y: [0, 7, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}
        >
          <p
            className="font-display text-lg leading-none font-extrabold"
            lang="ar"
            dir="rtl"
          >
            مرحبا
          </p>
          <p className="mt-1 text-[10px] font-bold text-ink-soft">
            Halo · Bahasa Arab
          </p>
        </motion.div>

        <motion.div
          className="absolute -top-7 left-1/2 z-10 hidden w-max -translate-x-1/2 -rotate-3 rounded-2xl border-2 border-ink/10 bg-sun px-4 py-2 text-center text-ink shadow-[0_5px_0_0_#d9a300] sm:block"
          animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
          transition={{
            duration: 6.5,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.6,
          }}
        >
          <p className="font-display text-xl leading-none font-extrabold" lang="ko">
            안녕하세요
          </p>
          <p className="mt-1 text-[10px] font-bold text-ink/70">
            Halo · Bahasa Korea
          </p>
        </motion.div>
      </div>
    </div>
  );
}
