import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Compass,
  Home,
  SearchX,
  Sparkles,
} from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { Mascot } from "@/components/mascot";

const QUICK_LINKS = [
  {
    href: "/",
    label: "Beranda",
    description: "Kembali ke halaman utama",
    icon: Home,
    tile: "bg-grape-soft text-grape border-grape/15",
  },
  {
    href: "/catalog",
    label: "Katalog kursus",
    description: "Pilih bahasa dan mulai belajar",
    icon: Compass,
    tile: "bg-[#fff8e1] text-[#b45309] border-[#ffe29a]",
  },
  {
    href: "/dashboard",
    label: "Progres saya",
    description: "Lihat poin, level, dan hari beruntun",
    icon: BarChart3,
    tile: "bg-sky-soft text-[#075985] border-[#bfe8ff]",
  },
];

export default function NotFound() {
  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-16 md:px-8 md:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"
      >
        <Sparkles className="animate-float absolute top-8 left-[8%] size-8 text-sun" />
        <span className="animate-float-slow absolute top-16 right-[10%] size-6 rounded-full bg-sky" />
        <span className="animate-wiggle absolute bottom-17 left-[14%] size-10 rounded-full border-4 border-lime/80" />
      </div>

      <div className="clay-card relative z-10 w-full rounded-[2.5rem] bg-white px-6 py-10 sm:px-12 sm:py-12">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
          <div
            aria-hidden="true"
            className="relative w-44 shrink-0 sm:w-52"
          >
            <div className="absolute inset-x-5 bottom-1 h-24 rotate-[-3deg] rounded-[1.75rem] border-2 border-line bg-grape-soft" />
            <Mascot className="animate-float-slow relative" bubble="?" />
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1.5 text-[11px] font-extrabold text-grape-deep">
                <SearchX className="size-3.5" />
                404
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1.5 text-[11px] font-extrabold text-ink">
                Halaman tidak ditemukan
              </span>
            </div>
            <h1 className="mt-4 font-display text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl">
              Halaman ini{" "}
              <span className="relative inline-block text-grape">
                nyasar.
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[0.06em] -z-10 h-[0.24em] -rotate-1 rounded-full bg-lime"
                />
              </span>
            </h1>
            <p className="mt-4 text-pretty leading-relaxed text-ink-soft">
              Tautan mungkin sudah berubah atau alamatnya salah ketik. Kembali ke
              beranda atau lihat katalog kursus yang tersedia.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
              <ButtonLink href="/" size="lg" className="rounded-2xl px-6">
                <Home className="size-5" />
                Kembali ke beranda
              </ButtonLink>
              <Link
                href="/catalog"
                className="action-pop inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white px-6 font-bold text-ink"
              >
                <Compass className="size-4 text-grape" />
                Buka katalog
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-9 border-t-2 border-line/70 pt-6">
          <p className="text-center text-xs font-extrabold tracking-wide text-ink-soft uppercase sm:text-left">
            Atau lanjutkan ke halaman ini
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-line/80 bg-paper/60 p-3 transition-colors hover:border-grape/30 hover:bg-grape-soft/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
                >
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl border-2 ${item.tile}`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-ink">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink-soft">
                      {item.description}
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-grape transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
