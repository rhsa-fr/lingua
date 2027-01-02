"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { describeError, forgotPassword } from "@/lib/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const response = await forgotPassword(email.trim());
      setSentMessage(response.message);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPanel
      title="Lupa kata sandi?"
      description="Masukkan email akunmu. Kami kirim tautan sekali pakai untuk membuat kata sandi baru."
      footer={
        <>
          Ingat kata sandimu?{" "}
          <Link
            href="/login"
            className="font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
          >
            Kembali ke halaman masuk
          </Link>
        </>
      }
    >
      {sentMessage ? (
        <div className="space-y-5">
          <Notice tone="success" title="Cek emailmu">
            <span className="inline-flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803d]" />
              {sentMessage}
            </span>
          </Notice>
          <p className="text-sm leading-relaxed text-ink-soft">
            Tautan punya masa berlaku terbatas dan hanya bisa dipakai satu
            kali. Kalau email tidak muncul dalam beberapa menit, periksa folder
            spam atau kirim ulang.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onPress={() => setSentMessage(null)}
              className="min-h-12 rounded-2xl border-2 border-line bg-white font-bold text-ink"
            >
              Kirim ke email lain
            </Button>
            <ButtonLink
              href="/login"
              fullWidth
              className="rounded-2xl px-5 text-base"
            >
              Ke halaman masuk
            </ButtonLink>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <TextField
            name="email"
            value={email}
            onChange={setEmail}
            isRequired
            className="w-full"
          >
            <Label className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Mail className="size-4 text-grape" />
              Email
            </Label>
            <Input
              type="email"
              autoComplete="email"
              placeholder="nama@contoh.com"
              className="h-12 w-full rounded-2xl border-2 border-line bg-white text-base text-ink shadow-none focus:border-grape"
            />
          </TextField>

          {error ? <Notice tone="danger">{error}</Notice> : null}

          <Button
            type="submit"
            size="lg"
            fullWidth
            isDisabled={loading}
            className="action-pop action-pop-grape min-h-12 rounded-2xl bg-grape px-5 text-base font-extrabold text-white"
          >
            {loading ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Mengirim...
              </>
            ) : (
              <>
                <Send className="size-5" />
                Kirim tautan baru
              </>
            )}
          </Button>
        </form>
      )}
    </AuthPanel>
  );
}
