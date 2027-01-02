"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Compass,
  Home,
  LogIn,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "@/components/session-provider";
import { cn } from "@/lib/utils";

interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
}

export function MobileTabBar() {
  const pathname = usePathname();
  const { accessToken, ready } = useSession();

  const tabs: TabItem[] = [
    { href: "/", label: "Beranda", icon: Home, active: pathname === "/" },
    {
      href: "/catalog",
      label: "Katalog",
      icon: Compass,
      active:
        pathname === "/catalog" ||
        pathname.startsWith("/course") ||
        pathname.startsWith("/lesson"),
    },
    ...(ready && accessToken
      ? [
          {
            href: "/review",
            label: "Kosakata",
            icon: RotateCcw,
            active: pathname.startsWith("/review"),
          },
          {
            href: "/dashboard",
            label: "Progres",
            icon: BarChart3,
            active:
              pathname.startsWith("/dashboard") ||
              pathname.startsWith("/settings"),
          },
        ]
      : [
          {
            href: "/login",
            label: "Masuk",
            icon: LogIn,
            active: pathname === "/login" || pathname === "/register",
          },
        ]),
  ];

  return (
    <nav
      aria-label="Navigasi cepat ponsel"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white/95 px-3 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-around gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className="group flex min-h-14 min-w-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
            >
              <span
                className={cn(
                  "flex h-8 w-12 items-center justify-center rounded-xl transition-all duration-200",
                  tab.active
                    ? "bg-grape text-white shadow-[0_3px_0_0_var(--brand-grape-deep)]"
                    : "bg-transparent text-ink-soft group-hover:bg-grape-soft group-hover:text-ink",
                )}
              >
                <Icon className="size-[1.15rem]" />
              </span>
              <span
                className={cn(
                  "text-[11px] leading-none font-extrabold",
                  tab.active ? "text-ink" : "text-ink-soft",
                )}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
