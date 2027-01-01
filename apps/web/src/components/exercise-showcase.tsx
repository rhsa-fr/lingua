import {
  ArrowDownUp,
  Headphones,
  Keyboard,
  Languages,
  ListChecks,
  Mic,
  Puzzle,
  TextCursorInput,
  type LucideIcon,
} from "lucide-react";

interface ExerciseShowcaseItem {
  icon: LucideIcon;
  label: string;
  description: string;
  badge: string;
  tile: string;
  badgeTone: string;
}

const EXERCISES: ExerciseShowcaseItem[] = [
  {
    icon: ListChecks,
    label: "Pilihan ganda",
    description: "Pilih satu jawaban paling tepat dari opsi yang tersedia.",
    badge: "Dinilai server",
    tile: "border-grape/15 bg-grape-soft text-grape",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: Keyboard,
    label: "Isian singkat",
    description: "Ketik jawaban singkat lalu biarkan server menilainya.",
    badge: "Dinilai server",
    tile: "border-[#ffe29a] bg-[#fff8e1] text-[#b45309]",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: Languages,
    label: "Terjemahan",
    description: "Terjemahkan kalimat dengan jawaban teks tulisanmu sendiri.",
    badge: "Dinilai server",
    tile: "border-[#bfe8ff] bg-sky-soft text-[#075985]",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: TextCursorInput,
    label: "Isi rumpang",
    description: "Lengkapi bagian kalimat yang kosong dengan kata yang tepat.",
    badge: "Dinilai server",
    tile: "border-[#ffd2c4] bg-coral-soft text-coral-deep",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: Headphones,
    label: "Simak pilihan",
    description: "Pilih jawaban yang sesuai dengan materi yang disimak.",
    badge: "Dinilai server",
    tile: "border-grape/15 bg-lilac text-grape-deep",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: Puzzle,
    label: "Cocokkan pasangan",
    description: "Pasangkan kata atau frasa dengan padanan yang cocok.",
    badge: "Dinilai server",
    tile: "border-[#c9f5d3] bg-[#effdf3] text-[#15803d]",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: ArrowDownUp,
    label: "Susun kalimat",
    description: "Urutkan kata-kata hingga menjadi kalimat yang benar.",
    badge: "Dinilai server",
    tile: "border-lime-deep/30 bg-lime text-ink",
    badgeTone: "bg-grape-soft text-grape-deep",
  },
  {
    icon: Mic,
    label: "Ucapkan",
    description: "Latihan tutur dicatat sebagai bagian dari proses belajar.",
    badge: "Dicatat",
    tile: "border-[#ffe29a] bg-sun text-ink",
    badgeTone: "bg-[#fff8e1] text-[#b45309]",
  },
];

export function ExerciseShowcase() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {EXERCISES.map((exercise, index) => {
        const Icon = exercise.icon;
        return (
          <article
            key={exercise.label}
            className="clay-card clay-hover flex animate-rise flex-col rounded-[1.6rem] bg-white p-5"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`flex size-12 items-center justify-center rounded-2xl border-2 shadow-[0_3px_0_0_rgba(31,27,78,0.08)] ${exercise.tile}`}
              >
                <Icon className="size-5.5" />
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${exercise.badgeTone}`}
              >
                {exercise.badge}
              </span>
            </div>
            <h3 className="mt-4 font-display text-2xl leading-none font-extrabold text-ink">
              {exercise.label}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              {exercise.description}
            </p>
          </article>
        );
      })}
    </div>
  );
}
