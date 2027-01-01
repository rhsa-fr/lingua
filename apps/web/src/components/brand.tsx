import Link from "next/link";
import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({
  className,
  markClassName,
  wordmarkClassName,
  onDark = false,
}: {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
  onDark?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-label="Lingua — beranda"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-10 items-center justify-center rounded-[0.95rem] border-2 border-grape-deep bg-grape text-white shadow-[0_4px_0_0_var(--brand-grape-deep)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105",
          markClassName,
        )}
      >
        <Languages className="size-5" strokeWidth={2.4} />
      </span>
      <span
        className={cn(
          "font-display text-[1.85rem] leading-none font-extrabold tracking-[-0.02em]",
          onDark ? "text-white" : "text-ink",
          wordmarkClassName,
        )}
      >
        Lingua
        <span aria-hidden="true" className="text-lime">
          .
        </span>
      </span>
    </Link>
  );
}
