import Link from "next/link";
import {
  CircleHelp,
  Compass,
  Flame,
  Globe2,
  Home,
  Layers,
  ListChecks,
  LogIn,
  PenLine,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { ButtonLink } from "@/components/button-link";

interface FooterLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

const LINK_GROUPS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Jelajahi",
    links: [
      { href: "/", label: "Beranda", icon: Home },
      { href: "/#fitur", label: "Kenapa Lingua", icon: Sparkles },
      { href: "/#latihan", label: "Jenis latihan", icon: PenLine },
      { href: "/#cara-kerja", label: "Cara kerja", icon: ListChecks },
      { href: "/#faq", label: "Tanya jawab", icon: CircleHelp },
    ],
  },
  {
    title: "Belajar",
    links: [
      { href: "/catalog", label: "Katalog kursus", icon: Compass },
      { href: "/#bahasa", label: "Bahasa tersedia", icon: Globe2 },
      { href: "/#kursus", label: "Kursus terbit", icon: Layers },
      { href: "/dashboard", label: "Progres saya", icon: Flame },
      { href: "/review", label: "Ulangi kosakata", icon: RotateCcw },
    ],
  },
];

const FOOTER_BADGES = [
  { icon: ShieldCheck, label: "Penilaian adil" },
  { icon: Flame, label: "Poin & hari beruntun tersimpan" },
  { icon: Smartphone, label: "Nyaman di ponsel" },
];

export function SiteFooter() {
  return (
    <footer className="relative mt-8 overflow-hidden rounded-t-[2.5rem] bg-ink text-white">
      <div
        aria-hidden="true"
        className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/[0.06]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-10 size-56 rounded-full bg-grape/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 left-1/4 size-48 rounded-full bg-lime/15 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-5 pt-12 pb-8 md:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.15fr_0.85fr_0.85fr_1fr] lg:gap-6">
          <div className="sm:col-span-2 lg:col-span-1">
            <Brand onDark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
              Belajar bahasa dengan ritme sendiri — latihan singkat, poin yang
              terkumpul, dan hari beruntun yang tercatat.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {FOOTER_BADGES.map((badge) => {
                const Icon = badge.icon;
                return (
                  <span
                    key={badge.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/85"
                  >
                    <Icon className="size-3.5 text-lime" />
                    {badge.label}
                  </span>
                );
              })}
            </div>
          </div>

          {LINK_GROUPS.map((group) => (
            <nav key={group.title} aria-label={`Tautan ${group.title}`}>
              <h2 className="font-display text-xl leading-none font-extrabold text-white">
                {group.title}
              </h2>
              <ul className="mt-4 space-y-1">
                {group.links.map((link) => {
                  const Icon = link.icon;
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/70 transition-colors hover:text-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/40 sm:min-h-9"
                      >
                        <Icon className="size-4 text-white/45 transition-colors group-hover:text-lime" />
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}

          <div>
            <h2 className="font-display text-xl leading-none font-extrabold text-white">
              Akun
            </h2>
            <div className="mt-4 grid gap-1">
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/70 transition-colors hover:text-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/40 sm:min-h-9"
              >
                <LogIn className="size-4 text-white/45" />
                Masuk ke akun
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/70 transition-colors hover:text-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/40 sm:min-h-9"
              >
                <UserPlus className="size-4 text-white/45" />
                Daftar akun baru
              </Link>
              <Link
                href="/settings"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/70 transition-colors hover:text-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/40 sm:min-h-9"
              >
                <Settings className="size-4 text-white/45" />
                Pengaturan akun
              </Link>
            </div>

            <div className="mt-5 rounded-[1.5rem] border-2 border-white/10 bg-white/[0.07] p-4">
              <p className="flex items-center gap-2 text-xs font-extrabold text-lime">
                <Sparkles className="size-3.5" />
                Mulai dari satu pelajaran
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                Buat akun untuk menyimpan poin, hari beruntun, dan progres
                kursusmu.
              </p>
              <ButtonLink
                href="/register"
                size="sm"
                tone="lime"
                className="mt-3.5 rounded-xl bg-lime px-4 text-sm font-extrabold text-ink hover:bg-[#d6f77a]"
              >
                Buat akun
              </ButtonLink>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs font-medium text-white/60 md:flex-row md:items-center md:justify-between">
          <p className="inline-flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-white/10 text-lime">
              <Globe2 className="size-3.5" />
            </span>
            © 2026 Lingua · Dibuat untuk pembelajar bahasa Indonesia.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-bold text-white/80">
              日本語
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-bold text-white/80">
              한국어
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-bold text-white/80">
              Bahasa Indonesia
            </span>
          </div>
        </div>
      </div>

      {/* Leave room for the fixed mobile tab bar. */}
      <div aria-hidden="true" className="h-16 md:hidden" />
    </footer>
  );
}
