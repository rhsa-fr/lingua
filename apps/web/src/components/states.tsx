import type { ReactNode } from "react";
import { AlertCircle, RefreshCw, type LucideIcon } from "lucide-react";
import { Button, Skeleton } from "@heroui/react";
import { Mascot } from "@/components/mascot";
import { cn } from "@/lib/utils";

export function ErrorState({
  message,
  onRetry,
  title = "Tidak bisa memuat data",
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div
      role="alert"
      className="clay-card flex flex-col gap-4 rounded-[1.8rem] bg-[#fff3f1] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#ffc9c0] bg-white text-coral-deep">
          <AlertCircle className="size-5" />
        </span>
        <div>
          <p className="font-display text-xl leading-tight font-bold text-ink">
            {title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="secondary"
          className="action-pop min-h-11 shrink-0 rounded-full border-2 border-line bg-white px-5 font-bold text-ink"
          onPress={onRetry}
        >
          <RefreshCw className="size-4" />
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "clay-card flex flex-col items-center justify-center rounded-[2rem] bg-white px-6 py-12 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="relative mx-auto w-40 shrink-0 sm:w-44"
      >
        <div className="absolute inset-x-5 bottom-1 h-24 rounded-[1.75rem] border-2 border-line bg-grape-soft" />
        <Mascot className="animate-float-slow relative" />
        <span className="absolute right-0 bottom-3 flex size-11 items-center justify-center rounded-2xl border-2 border-line bg-white text-grape shadow-[0_4px_0_0_#e6e1f9]">
          <Icon className="size-5" />
        </span>
      </div>
      <h2 className="mt-5 font-display text-3xl leading-tight font-extrabold text-ink">
        {title}
      </h2>
      <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-ink-soft">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function CourseGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className={cn(
        "grid gap-6",
        count >= 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2",
      )}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="clay-card overflow-hidden rounded-[1.8rem] bg-white"
        >
          <Skeleton className="h-36 w-full rounded-none sm:h-40" />
          <div className="p-5 sm:p-6">
            <Skeleton className="h-8 w-3/4 rounded-xl" />
            <Skeleton className="mt-3 h-4 w-1/2 rounded-lg" />
            <div className="mt-5 flex gap-2">
              <Skeleton className="h-7 w-28 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
            <Skeleton className="mt-6 h-11 w-40 rounded-2xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
