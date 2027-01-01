import { Plus, Sparkles, Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Playful floating shapes that sit behind section content. */
export function DecorativeDoodles({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden",
        className,
      )}
    >
      <Sparkles className="animate-float absolute top-10 left-[5%] hidden size-8 text-sun md:block" />
      <Star className="animate-float-slow absolute top-24 right-[7%] hidden size-7 rotate-12 fill-coral/30 text-coral lg:block" />
      <Plus className="animate-wiggle absolute bottom-16 left-[44%] hidden size-6 text-grape/50 lg:block" />
      <span className="animate-float-slow absolute top-1/2 left-[2%] hidden size-16 rounded-full border-4 border-lime/70 lg:block" />
      <span
        className="animate-float absolute right-[3%] bottom-12 hidden size-5 rounded-full bg-sky md:block"
        style={{ animationDelay: "1.2s" }}
      />
      <svg
        className="absolute right-[15%] bottom-9 hidden h-10 w-28 text-grape/35 lg:block"
        viewBox="0 0 112 40"
        fill="none"
      >
        <path
          d="M4 28 C 18 4, 32 4, 44 22 S 70 40, 84 18 S 102 6, 108 14"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="1 10"
        />
      </svg>
    </div>
  );
}
