import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Clock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
} from "lucide-react";

const CTA_CHIPS = [
  { icon: Clock, label: "Pelajaran singkat" },
  { icon: ShieldCheck, label: "Progres tersimpan di akun" },
  { icon: Smartphone, label: "Bisa dari ponsel" },
];

export function LandingCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 md:px-8 md:pb-28">
      <div className="relative overflow-hidden rounded-[2.75rem] bg-grape px-6 py-12 text-white shadow-[0_10px_0_0_#312e81,0_44px_70px_-36px_rgba(79,70,229,0.6)] sm:px-12 sm:py-16">
        <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-48 rounded-full bg-sun sm:size-56"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-16 size-48 rounded-full bg-sky/20"
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-extrabold text-lime">
              <Sparkles className="size-3.5" />
              Mulai dari satu pelajaran
            </span>
            <h2 className="mt-5 font-display text-4xl leading-[0.98] font-extrabold sm:text-6xl">
              Mulai dari satu <span className="text-lime">salam</span> hari ini.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
              Belum perlu rencana besar. Buka katalog, pilih kursus, dan
              selesaikan satu pelajaran pertamamu.
            </p>

            <ul className="mt-5 flex flex-wrap gap-2">
              {CTA_CHIPS.map((chip) => {
                const Icon = chip.icon;
                return (
                  <li
                    key={chip.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90"
                  >
                    <Icon className="size-3.5 text-lime" />
                    {chip.label}
                  </li>
                );
              })}
            </ul>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/catalog"
                className="action-pop action-pop-lime inline-flex min-h-12 items-center gap-2 rounded-2xl bg-lime px-6 font-display text-lg font-extrabold text-ink transition-colors hover:bg-[#d6f77a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
              >
                Buka katalog
                <ArrowUpRight className="size-5" />
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-white/70 bg-white/10 px-5 text-base font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
              >
                <UserPlus className="size-4.5" />
                Buat akun
              </Link>
            </div>
          </div>

          <div aria-hidden="true" className="relative hidden h-64 lg:block">
            <div
              className="animate-float-slow absolute top-1 left-0 z-10 w-max -rotate-3 rounded-2xl border-2 border-line bg-white px-3.5 py-2 text-ink shadow-[0_4px_0_0_#e6e1f9]"
              style={{ animationDelay: "0.6s" }}
            >
              <p
                className="font-display text-lg leading-none font-extrabold"
                lang="ar"
                dir="rtl"
              >
                مرحبا
              </p>
              <p className="mt-0.5 text-[10px] font-bold text-ink-soft">
                Halo · Bahasa Arab
              </p>
            </div>
            <div className="animate-float absolute top-0 right-8 w-60 rotate-3 rounded-3xl border-2 border-line bg-white p-5 text-ink shadow-[0_6px_0_0_rgba(31,27,78,0.25)]">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-coral-soft px-2.5 py-1 text-[10px] font-extrabold text-coral-deep">
                  Bahasa Jepang
                </span>
                <span className="rounded-full bg-[#effdf3] px-2.5 py-1 text-[10px] font-extrabold text-[#15803d]">
                  Benar
                </span>
              </div>
              <p
                className="mt-3 font-display text-4xl leading-none font-extrabold"
                lang="ja"
              >
                こんにちは
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft">
                <Check className="size-3.5 text-[#16a34a]" strokeWidth={3} />
                Konnichiwa · Halo
              </p>
            </div>
            <div className="animate-float-slow absolute bottom-0 left-2 w-56 -rotate-6 rounded-3xl border-2 border-ink/10 bg-sun p-5 text-ink shadow-[0_6px_0_0_#d9a300]">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/60 px-2.5 py-1 text-[10px] font-extrabold text-ink/75">
                  Bahasa Korea
                </span>
                <span className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-extrabold text-lime">
                  +10 poin
                </span>
              </div>
              <p className="mt-3 font-display text-4xl leading-none font-extrabold" lang="ko">
                안녕하세요
              </p>
              <p className="mt-2 text-sm font-bold text-ink/70">
                Annyeonghaseyo · Halo
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
