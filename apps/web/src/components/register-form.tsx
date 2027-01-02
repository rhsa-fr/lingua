"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UserRound,
} from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { PasswordField } from "@/components/password-field";
import { describeError, register, resendVerification } from "@/lib/api";

export function RegisterForm() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        display_name: displayName.trim(),
      });
      setDone(true);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resending || !email.trim()) return;
    setResendError(null);
    setResendMessage(null);
    setResending(true);
    try {
      const response = await resendVerification(email.trim());
      setResendMessage(response.message);
    } catch (caught) {
      setResendError(describeError(caught));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthPanel
      title={done ? "Cek emailmu" : "Buat akun"}
      description={
        done
          ? "Satu langkah lagi sebelum kamu bisa mulai belajar."
          : "Simpan progres, poin, dan hari beruntun belajarmu dalam satu akun."
      }
      footer={
        done ? null : (
          <>
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
            >
              Masuk
            </Link>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-5">
          <Notice tone="success" title="Akun dibuat">
            Akun dibuat. Cek email untuk konfirmasi sebelum masuk.
          </Notice>
          <div className="flex items-center gap-3 rounded-2xl bg-grape-soft p-4 text-sm font-semibold text-grape-deep">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-white bg-white text-grape">
              <MailCheck className="size-5" />
            </span>
            Setelah email dikonfirmasi, kamu bisa masuk dan langsung memilih
            kursus pertamamu.
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-[11px] font-bold text-ink-soft">
              <ShieldCheck className="size-3.5 text-grape" />
              Progres tersimpan
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-[11px] font-bold text-ink-soft">
              <CheckCircle2 className="size-3.5 text-grape" />
              Poin & hari beruntun tercatat
            </span>
          </div>
          <div className="rounded-2xl border-2 border-line bg-paper p-3.5">
            <p className="text-xs font-semibold leading-relaxed text-ink-soft">
              Tidak menemukan emailnya? Periksa folder spam, lalu kirim ulang
              tautan ke{" "}
              <span className="font-bold text-ink">{email.trim()}</span>.
            </p>
            <Button
              type="button"
              variant="secondary"
              fullWidth
              isDisabled={resending}
              onPress={handleResend}
              className="mt-3 min-h-11 rounded-xl border-2 border-line bg-white font-bold text-ink"
            >
              {resending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Mengirim...
                </>
              ) : (
                <>
                  <RefreshCw className="size-4 text-grape" />
                  Kirim ulang tautan
                </>
              )}
            </Button>
            {resendMessage ? (
              <p
                role="status"
                className="mt-2.5 flex items-start gap-1.5 text-xs font-semibold text-[#166534]"
              >
                <MailCheck className="mt-0.5 size-3.5 shrink-0" />
                {resendMessage}
              </p>
            ) : null}
            {resendError ? (
              <p role="alert" className="mt-2.5 text-xs font-semibold text-coral-deep">
                {resendError}
              </p>
            ) : null}
          </div>
          <ButtonLink
            href="/login"
            size="lg"
            fullWidth
            className="rounded-2xl px-5 text-base"
          >
            Ke halaman masuk
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4.5">
          <TextField
            name="display_name"
            value={displayName}
            onChange={setDisplayName}
            isRequired
            className="w-full"
          >
            <Label className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <UserRound className="size-4 text-grape" />
              Nama tampilan
            </Label>
            <Input
              autoComplete="nickname"
              placeholder="Nama panggilanmu"
              className="h-12 w-full rounded-2xl border-2 border-line bg-white text-base text-ink shadow-none focus:border-grape"
            />
          </TextField>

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

          <PasswordField
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder="Minimal 12 karakter"
            minLength={12}
            description="Minimal 12 karakter."
          />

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
                Memproses...
              </>
            ) : (
              <>
                <UserPlus className="size-5" />
                Daftar
              </>
            )}
          </Button>
        </form>
      )}
    </AuthPanel>
  );
}
