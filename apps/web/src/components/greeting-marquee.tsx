import { Sparkles } from "lucide-react";

const GREETINGS = [
  { script: "こんにちは", label: "Halo", tone: "text-sun" },
  { script: "안녕하세요", label: "Halo", tone: "text-sky" },
  { script: "ありがとう", label: "Terima kasih", tone: "text-lime" },
  { script: "감사합니다", label: "Terima kasih", tone: "text-sun" },
  { script: "おはよう", label: "Selamat pagi", tone: "text-sky" },
  { script: "좋은 아침", label: "Selamat pagi", tone: "text-lime" },
  { script: "Halo!", label: "Bahasa Indonesia", tone: "text-sun" },
  { script: "Sampai jumpa", label: "Sampai nanti", tone: "text-sky" },
];

function GreetingRow({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul
      aria-hidden={hidden || undefined}
      className="flex shrink-0 items-center gap-3 pr-3"
    >
      {GREETINGS.map((item, index) => (
        <li key={`${item.script}-${index}`} className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.07] px-4 py-2 shadow-[0_2px_0_0_rgba(0,0,0,0.2)]">
            <span
              className={`font-display text-lg leading-none font-extrabold ${item.tone}`}
            >
              {item.script}
            </span>
            <span className="text-xs font-bold whitespace-nowrap text-white/65">
              {item.label}
            </span>
          </span>
          <Sparkles className="size-4 shrink-0 text-white/25" />
        </li>
      ))}
    </ul>
  );
}

export function GreetingMarquee() {
  return (
    <div
      aria-hidden="true"
      className="marquee relative -mx-2 overflow-hidden py-3 select-none sm:py-4"
    >
      <div className="-rotate-1 scale-[1.02] border-y-2 border-grape-deep bg-ink py-4 shadow-[0_8px_0_0_rgba(49,46,129,0.18)]">
        <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/[0.04]" />
        <div className="animate-marquee relative flex w-max">
          <GreetingRow />
          <GreetingRow hidden />
        </div>
      </div>
    </div>
  );
}
