import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  danger: {
    wrapper: "border-[#ffc9c0] bg-[#fff3f1]",
    icon: "border-[#ffd6cf] bg-white text-coral-deep",
    Icon: AlertCircle,
  },
  success: {
    wrapper: "border-[#b8efc6] bg-[#effdf3]",
    icon: "border-[#c9f5d3] bg-white text-[#15803d]",
    Icon: CheckCircle2,
  },
  info: {
    wrapper: "border-[#d6d0fa] bg-[#f3f0ff]",
    icon: "border-[#ddd8fb] bg-white text-grape",
    Icon: Info,
  },
  warning: {
    wrapper: "border-[#ffe29a] bg-[#fff8e1]",
    icon: "border-[#ffe9b5] bg-white text-[#b45309]",
    Icon: TriangleAlert,
  },
} as const;

export function Notice({
  tone = "info",
  title,
  children,
  className,
  role,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  const config = TONES[tone];
  const Icon = config.Icon;

  return (
    <div
      role={role ?? (tone === "danger" ? "alert" : "status")}
      className={cn(
        "flex items-start gap-3.5 rounded-2xl border-2 p-4",
        config.wrapper,
        className,
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl border-2",
          config.icon,
        )}
      >
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-ink">
        {title ? (
          <p className="font-display text-lg leading-tight font-bold text-ink">
            {title}
          </p>
        ) : null}
        <div className={cn(title && "mt-1", "text-ink-soft")}>{children}</div>
      </div>
    </div>
  );
}
