"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronRight,
  Compass,
  Flame,
  Home,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, Skeleton } from "@heroui/react";
import { Brand } from "@/components/brand";
import { useSession } from "@/components/session-provider";
import { logout } from "@/lib/api";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  description: string;
  badge: string;
  icon: LucideIcon;
  matches: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Beranda",
    description: "Sorotan fitur dan cara mulai belajar",
    badge: "Mulai di sini",
    icon: Home,
    matches: (pathname) => pathname === "/",
  },
  {
    href: "/catalog",
    label: "Katalog",
    description: "Jelajahi bahasa dan kursus yang terbit",
    badge: "Pilih kursus",
    icon: Compass,
    matches: (pathname) =>
      pathname === "/catalog" ||
      pathname.startsWith("/course") ||
      pathname.startsWith("/lesson"),
  },
  {
    href: "/review",
    label: "Kosakata",
    description: "Ulangi kosakata yang sudah dipelajari",
    badge: "Ulangi",
    icon: RotateCcw,
    matches: (pathname) => pathname.startsWith("/review"),
  },
  {
    href: "/#cara-kerja",
    label: "Cara kerja",
    description: "Tiga langkah dari pilih kursus sampai dapat poin",
    badge: "3 langkah",
    icon: ListChecks,
    matches: () => false,
  },
  {
    href: "/dashboard",
    label: "Progres saya",
    description: "Poin, level, hari beruntun, dan kursus yang diikuti",
    badge: "Poin & beruntun",
    icon: BarChart3,
    matches: (pathname) => pathname.startsWith("/dashboard"),
  },
];

const HEADER_PROMISES = [
  { icon: ShieldCheck, label: "Penilaian jujur" },
  { icon: Flame, label: "Poin & hari beruntun tersimpan" },
  { icon: Sparkles, label: "Latihan singkat tiap hari" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, refreshToken, ready, clearSession } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if (refreshToken) await logout(refreshToken);
    } catch {
      // Local sign-out must still clear the browser session.
    } finally {
      clearSession();
      setLoggingOut(false);
      setMenuOpen(false);
      router.push("/");
    }
  }

  return (
    <>
      <div className="hidden bg-ink text-white sm:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-1.5 text-[11px] font-bold sm:px-8">
          <p className="inline-flex items-center gap-2 text-white/85">
            <Sparkles className="size-3.5 text-lime" />
            <span>Penilaian jawaban yang jujur</span>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <span className="hidden md:inline">
              Poin, hari beruntun, dan progres tersimpan di akunmu
            </span>
            <span className="md:hidden">Poin &amp; progres tersimpan</span>
          </p>
          <p className="hidden shrink-0 items-center gap-2 lg:flex">
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-lime">
              日本語
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-sky">
              한국어
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-sun">
              Bahasa Indonesia
            </span>
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b-2 border-line/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 md:px-8">
          <Brand />

          <nav
            aria-label="Navigasi utama"
            className="ml-3 hidden flex-1 items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.matches(pathname);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
                    active
                      ? "bg-grape text-white shadow-[0_4px_0_0_var(--brand-grape-deep)]"
                      : "text-ink-soft hover:bg-grape-soft hover:text-ink",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 transition-transform duration-200 group-hover:-rotate-6",
                      active ? "text-lime" : "text-grape",
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {!ready ? (
              <Skeleton className="h-11 w-28 rounded-full" />
            ) : accessToken ? (
              <>
                <Link
                  href="/settings"
                  className="hidden min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 text-sm font-bold text-ink transition-colors hover:border-grape/30 hover:bg-grape-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30 xl:inline-flex"
                >
                  <Settings className="size-4 text-grape" />
                  Pengaturan
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label="Keluar"
                  className="action-pop min-h-11 min-w-11 justify-center rounded-full border-2 border-line bg-white px-3 font-bold text-ink sm:px-4"
                  onPress={handleLogout}
                  isDisabled={loggingOut}
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">
                    {loggingOut ? "Keluar..." : "Keluar"}
                  </span>
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-grape-soft hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30 sm:inline-flex sm:px-4"
                >
                  <LogIn className="size-4 text-grape" />
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="button button--primary button--sm action-pop action-pop-grape hidden min-h-11 items-center gap-1.5 rounded-full bg-grape px-4 font-bold text-white sm:inline-flex"
                >
                  <UserPlus className="size-4" />
                  Daftar
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              className="inline-flex size-11 items-center justify-center rounded-2xl border-2 border-line bg-white text-ink transition-colors hover:bg-grape-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30 lg:hidden"
            >
              {menuOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div
            id="mobile-menu"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b-2 border-line bg-white shadow-[0_18px_40px_-24px_rgba(31,27,78,0.45)] lg:hidden"
          >
            <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 md:px-8">
              <p className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-ink-soft uppercase">
                <Compass className="size-3.5 text-grape" />
                Navigasi
              </p>
              <div className="mt-2.5 grid gap-1.5">
                {NAV_ITEMS.map((item) => {
                  const active = item.matches(pathname);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-14 items-center gap-3 rounded-2xl border-2 px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
                        active
                          ? "border-grape/30 bg-grape-soft"
                          : "border-transparent hover:border-line hover:bg-paper",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl border-2",
                          active
                            ? "border-grape-deep bg-grape text-lime"
                            : "border-line bg-white text-grape",
                        )}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-ink">
                            {item.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                              active
                                ? "bg-grape text-white"
                                : "bg-grape-soft text-grape-deep",
                            )}
                          >
                            {item.badge}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs font-medium text-ink-soft">
                          {item.description}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-soft" />
                    </Link>
                  );
                })}
              </div>

              {ready && accessToken ? (
                <div className="mt-4 space-y-2.5 border-t-2 border-line/70 pt-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="button button--primary action-pop action-pop-grape inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-grape px-4 font-bold text-white"
                    >
                      <BarChart3 className="size-4" />
                      Buka progres
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="action-pop inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line bg-white px-4 font-bold text-ink"
                    >
                      <Settings className="size-4 text-grape" />
                      Pengaturan
                    </Link>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    fullWidth
                    className="action-pop min-h-12 rounded-2xl border-2 border-line bg-white font-bold text-ink"
                    onPress={handleLogout}
                    isDisabled={loggingOut}
                  >
                    <LogOut className="size-4" />
                    {loggingOut ? "Keluar..." : "Keluar dari akun"}
                  </Button>
                </div>
              ) : ready ? (
                <div className="mt-4 grid grid-cols-2 gap-2.5 border-t-2 border-line/70 pt-4">
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="action-pop inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line bg-white px-4 font-bold text-ink"
                  >
                    <LogIn className="size-4 text-grape" />
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className="button button--primary action-pop action-pop-grape inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-grape px-4 font-bold text-white"
                  >
                    <UserPlus className="size-4" />
                    Daftar
                  </Link>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {HEADER_PROMISES.map((promise) => {
                  const Icon = promise.icon;
                  return (
                    <span
                      key={promise.label}
                      className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink-soft"
                    >
                      <Icon className="size-3.5 text-grape" />
                      {promise.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </header>
    </>
  );
}
