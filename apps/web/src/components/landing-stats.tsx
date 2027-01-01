"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  Flame,
  Languages,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import NumberFlow from "@number-flow/react";
import { Button, Skeleton } from "@heroui/react";
import { courses, describeError, languages } from "@/lib/api";
import { cn } from "@/lib/utils";

interface StatsState {
  key: string;
  languageCount: number;
  courseCount: number;
  error?: string;
}

const TILES: {
  key: "languages" | "courses" | "server" | "streak";
  icon: LucideIcon;
  pill: string;
  iconWrap: string;
  rotate: string;
  label: string;
}[] = [
  {
    key: "languages",
    icon: Languages,
    pill: "bg-grape text-white",
    iconWrap: "bg-white text-grape",
    rotate: "sm:-rotate-2",
    label: "bahasa tersedia",
  },
  {
    key: "courses",
    icon: BookOpenCheck,
    pill: "bg-sun text-ink",
    iconWrap: "bg-white text-[#b45309]",
    rotate: "sm:rotate-1",
    label: "kursus sudah terbit",
  },
  {
    key: "server",
    icon: ShieldCheck,
    pill: "bg-lime text-ink",
    iconWrap: "bg-white text-[#166534]",
    rotate: "sm:-rotate-1",
    label: "penilaian di server",
  },
  {
    key: "streak",
    icon: Flame,
    pill: "bg-coral-soft text-coral-deep",
    iconWrap: "bg-white text-coral-deep",
    rotate: "sm:rotate-2",
    label: "XP & streak tercatat",
  },
];

export function LandingStats() {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<StatsState | null>(null);
  const requestKey = String(reloadKey);

  useEffect(() => {
    let cancelled = false;

    Promise.all([languages(), courses(null, null)]).then(
      ([languagePage, coursePage]) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languageCount: languagePage.total,
          courseCount: coursePage.total,
        });
      },
      (caught) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languageCount: 0,
          courseCount: 0,
          error: describeError(caught),
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const current = state?.key === requestKey ? state : null;

  if (!current) {
    return (
      <div
        aria-hidden="true"
        className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 lg:grid-cols-4 lg:gap-6"
      >
        {TILES.map((tile) => (
          <div key={tile.key} className="flex flex-col items-center">
            <Skeleton className="h-[4.5rem] w-full rounded-[1.75rem] sm:rounded-full" />
            <Skeleton className="mt-2.5 h-3 w-24 rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  if (current.error) {
    return (
      <div
        role="alert"
        className="clay-card flex flex-col gap-3 rounded-[1.5rem] bg-[#fff3f1] p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink">
          <AlertCircle className="size-5 shrink-0 text-coral-deep" />
          Ringkasan katalog belum bisa dimuat saat ini.
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="action-pop min-h-11 shrink-0 rounded-full border-2 border-line bg-white px-4 font-bold text-ink"
          onPress={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw className="size-4" />
          Coba lagi
        </Button>
      </div>
    );
  }

  return (
    <dl className="relative grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 lg:grid-cols-4 lg:gap-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-9 hidden border-t-2 border-dashed border-grape/20 lg:block"
      />
      {TILES.map((tile, index) => {
        const Icon = tile.icon;
        const value =
          tile.key === "languages" ? (
            <NumberFlow value={current.languageCount} locales="id-ID" />
          ) : tile.key === "courses" ? (
            <NumberFlow value={current.courseCount} locales="id-ID" />
          ) : tile.key === "server" ? (
            "100%"
          ) : (
            "Aktif"
          );
        return (
          <div
            key={tile.key}
            className="relative flex animate-rise flex-col-reverse items-center"
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <dt className="mt-2.5 flex items-center gap-1.5 text-center text-[11px] leading-tight font-extrabold tracking-[0.08em] text-ink-soft uppercase sm:text-xs">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-grape"
              />
              {tile.label}
            </dt>
            <dd
              className={cn(
                "clay-card flex min-h-18 w-full flex-col items-center justify-center gap-1 rounded-[1.75rem] border-2 border-ink/10 px-4 py-3 transition-transform duration-300 hover:rotate-0 sm:flex-row sm:gap-3 sm:rounded-full sm:px-5",
                tile.pill,
                tile.rotate,
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full shadow-[0_2px_0_0_rgba(31,27,78,0.15)]",
                  tile.iconWrap,
                )}
              >
                <Icon className="size-4.5" />
              </span>
              <span className="font-display text-3xl leading-none font-extrabold sm:text-4xl">
                {value}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
