import { Check, Flame, Sparkles } from "lucide-react";
import { Mascot } from "@/components/mascot";

/**
 * Hero-style illustration for the "pelan-pelan" band and auth pages.
 * Decorative only: all essential meaning lives in the adjacent copy.
 */
export function MascotScene({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative mx-auto w-full max-w-[480px] px-3 py-10 select-none sm:px-6 ${className ?? ""}`}
    >
      <div className="absolute inset-x-8 top-12 bottom-8 -rotate-3 rounded-[3rem] border-2 border-line bg-grape-soft" />
      <div className="absolute inset-x-5 top-8 bottom-10 rotate-2 rounded-[3rem] border-2 border-line bg-white shadow-[0_6px_0_0_#e6e1f9]" />

      <div className="relative mx-auto aspect-[5/4] w-[88%] overflow-hidden rounded-[2.75rem] border-2 border-grape-deep bg-grape shadow-[0_10px_0_0_#312e81,0_36px_60px_-30px_rgba(79,70,229,0.55)]">
        <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
        <div className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-sun" />
        <div className="pointer-events-none absolute -bottom-14 -left-10 size-40 rounded-full bg-lime/70" />
        <div className="pointer-events-none absolute top-1/2 left-6 size-6 rounded-full border-2 border-white/25" />
        <Mascot
          bubble={null}
          className="animate-float-slow absolute bottom-1 left-1/2 w-[84%] -translate-x-1/2"
        />
      </div>

      <div
        className="animate-float absolute top-6 left-0 z-10 rounded-2xl border-2 border-line bg-white px-3.5 py-2 text-ink shadow-[0_4px_0_0_#e6e1f9]"
        style={{ animationDelay: "0.4s" }}
      >
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-grape-soft text-grape">
            <Sparkles className="size-3.5" />
          </span>
          <div>
            <p className="font-display text-lg leading-none font-extrabold">
              こんにちは
            </p>
            <p className="mt-0.5 text-[10px] font-bold text-ink-soft">
              Halo · Bahasa Jepang
            </p>
          </div>
        </div>
      </div>

      <div
        className="animate-float absolute top-5 right-10 z-10 hidden rounded-2xl border-2 border-line bg-white px-3 py-1.5 text-ink shadow-[0_4px_0_0_#e6e1f9] sm:block"
        style={{ animationDelay: "1.5s" }}
      >
        <p
          className="font-display text-base leading-none font-extrabold"
          lang="ar"
          dir="rtl"
        >
          مرحبا
        </p>
        <p className="mt-0.5 text-[9px] font-bold text-ink-soft">
          Halo · Bahasa Arab
        </p>
      </div>

      <div
        className="animate-float-slow absolute top-24 right-0 z-10 rounded-2xl border-2 border-ink/10 bg-sun px-3.5 py-2 text-ink shadow-[0_4px_0_0_#d9a300] sm:top-28"
        style={{ animationDelay: "1.1s" }}
      >
        <p className="font-display text-lg leading-none font-extrabold" lang="ko">
          안녕하세요
        </p>
        <p className="mt-0.5 text-[10px] font-bold text-ink/70">
          Halo · Bahasa Korea
        </p>
      </div>

      <div
        className="animate-float absolute bottom-4 right-2 z-10 rounded-2xl border-2 border-line bg-white px-3 py-2 text-ink shadow-[0_4px_0_0_#e6e1f9] sm:right-4"
        style={{ animationDelay: "1.8s" }}
      >
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-lime text-ink">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <div>
            <p className="text-xs leading-none font-extrabold">Benar!</p>
            <p className="mt-0.5 text-[10px] font-bold text-grape-deep">
              +10 poin
            </p>
          </div>
        </div>
      </div>

      <div
        className="animate-float-slow absolute bottom-16 left-0 z-10 hidden rounded-2xl border-2 border-line bg-[#fff8e1] px-3 py-2 text-ink shadow-[0_4px_0_0_#ffe29a] sm:block"
        style={{ animationDelay: "0.9s" }}
      >
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-white text-coral-deep">
            <Flame className="size-3.5" />
          </span>
          <div>
            <p className="text-[10px] font-bold text-ink-soft">Hari beruntun</p>
            <p className="font-display text-base leading-none font-extrabold">
              Terjaga
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
