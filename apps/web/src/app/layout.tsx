import type { Metadata, Viewport } from "next";
import { Baloo_2, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { MotionProvider } from "@/components/motion-provider";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SessionProvider } from "@/components/session-provider";
import { cn } from "@/lib/utils";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const baloo = Baloo_2({
  subsets: ["latin"],
  variable: "--font-baloo",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Lingua — Belajar bahasa, rasanya kayak main",
    template: "%s · Lingua",
  },
  description:
    "Pilih kursus bahasa asing, kerjakan latihan singkat, dan kumpulkan poin sambil menjaga semangat belajar tiap hari.",
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={cn(jakarta.variable, baloo.variable, "font-sans")}
    >
      <body className="relative flex min-h-dvh flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="animate-blob absolute -top-40 -left-32 size-[30rem] rounded-full bg-grape/10 blur-3xl" />
          <div
            className="animate-blob-slow absolute top-1/3 -right-40 size-[26rem] rounded-full bg-sun/20 blur-3xl"
            style={{ animationDelay: "3s" }}
          />
          <div className="animate-blob absolute bottom-0 left-1/4 size-[24rem] rounded-full bg-sky/15 blur-3xl [animation-delay:7s]" />
        </div>

        <a href="#main-content" className="skip-link">
          Lewati ke konten
        </a>

        <SessionProvider>
          <MotionProvider>
            <SiteHeader />
            <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
              {children}
            </div>
            <SiteFooter />
            <MobileTabBar />
            <Toaster
              position="top-center"
              toastOptions={{
                style: {
                  borderRadius: "1.1rem",
                  border: "2px solid #e3ddf8",
                  boxShadow: "0 5px 0 0 #e6e1f9",
                  color: "#1f1b4e",
                  fontFamily: "var(--font-jakarta)",
                  fontWeight: 600,
                },
              }}
            />
          </MotionProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
