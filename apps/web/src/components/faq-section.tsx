import { ArrowUpRight, CircleHelp, Plus } from "lucide-react";
import { ButtonLink } from "@/components/button-link";

const FAQ_ITEMS = [
  {
    question: "Apakah jawabanku dinilai dengan adil?",
    answer:
      "Ya. Setiap jawaban diperiksa dengan cara yang sama, jadi skor, poin, dan progres selalu konsisten.",
  },
  {
    question: "Apa yang terjadi kalau skor belum mencapai 70%?",
    answer:
      "Pelajaran belum dianggap selesai, tetapi poin yang kamu dapat tetap dicatat. Kamu bisa mengulang pelajaran yang sama sampai lulus.",
  },
  {
    question: "Apakah bisa belajar tanpa membuat akun?",
    answer:
      "Kamu bisa membuka katalog dan melihat pelajaran. Untuk mengirim jawaban dan menyimpan progres, kamu perlu masuk ke akun terlebih dahulu.",
  },
  {
    question: "Bagaimana poin dan hari beruntun dihitung?",
    answer:
      "Keduanya dihitung otomatis setelah pelajaran selesai. Pelajaran yang lulus menambah poin dan memperbarui hari beruntunmu; ringkasannya ada di halaman Progres saya.",
  },
  {
    question: "Bahasa apa saja yang sudah tersedia?",
    answer:
      "Saat ini katalog memuat Bahasa Jepang, Bahasa Korea, dan Bahasa Arab. Daftar terbaru selalu tampil di halaman katalog dan bagian bahasa di halaman ini.",
  },
  {
    question: "Apakah pelajaran punya ilustrasi dan audio?",
    answer:
      "Ya. Kosakata pelajaran dan kartu ulangan dilengkapi gambar, lalu tombol Dengarkan memutar pengucapan lewat suara perangkat bila didukung. Suara diproses di perangkat, bukan diunduh dari internet.",
  },
  {
    question: "Apakah latihan ucapan sudah dinilai otomatis?",
    answer:
      "Belum. Latihan ucapan dicatat sebagai bagian dari proses belajar, sedangkan soal pilihan, isian, terjemahan, dan susun kalimat diperiksa dengan teliti.",
  },
  {
    question: "Apakah ada aplikasi Android atau iOS?",
    answer:
      "Belum. Untuk saat ini Lingua bisa dibuka di HP maupun komputer lewat web, dengan tampilan yang menyesuaikan layar kecil.",
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 md:px-8 md:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
            <CircleHelp className="size-3.5 text-grape" />
            Tanya jawab
          </span>
          <h2 className="mt-5 font-display text-4xl leading-[1.02] font-extrabold text-ink sm:text-5xl">
            Masih ada yang{" "}
            <span className="text-grape">mau ditanyakan?</span>
          </h2>
          <p className="mt-4 max-w-md text-pretty leading-relaxed text-ink-soft">
            Jawaban singkat tentang cara Lingua menilai latihan, menyimpan
            progres, dan menemani kebiasaan belajarmu.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="rounded-full bg-grape-soft px-3 py-1.5 text-xs font-bold text-grape-deep">
              {FAQ_ITEMS.length} pertanyaan
            </span>
            <span className="rounded-full bg-lime/60 px-3 py-1.5 text-xs font-bold text-ink">
              Jawaban jujur, tanpa janji kosong
            </span>
          </div>
          <ButtonLink
            href="/catalog"
            className="mt-6 rounded-2xl px-5"
          >
            Lihat kursus yang tersedia
            <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>

        <div className="grid gap-3">
          {FAQ_ITEMS.map((item, index) => (
            <details
              key={item.question}
              className="group clay-card rounded-[1.5rem] bg-white px-5 py-1 open:border-grape/30 open:shadow-[0_5px_0_0_rgba(79,70,229,0.18),0_26px_50px_-34px_rgba(31,27,78,0.38)]"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3.5 py-3 text-left font-bold text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/25 [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-paper font-display text-sm font-extrabold text-grape-deep group-open:border-grape/25 group-open:bg-grape-soft"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 font-display text-xl leading-tight font-extrabold sm:text-[1.35rem]">
                  {item.question}
                </span>
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-grape transition-transform duration-200 group-open:rotate-45 group-open:bg-grape group-open:text-white"
                >
                  <Plus className="size-4" strokeWidth={2.6} />
                </span>
              </summary>
              <p className="pb-4 pl-[2.9rem] text-sm leading-relaxed text-ink-soft">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
