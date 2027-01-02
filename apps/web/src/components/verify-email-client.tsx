"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { describeError, resendVerification, verifyEmail } from "@/lib/api";
import type { UserView } from "@/lib/types";

type VerifyState =
  | { kind: "idle" }
  | { kind: "verifying" }
  | { kind: "success"; user: UserView }
  | { kind: "error"; message: string };

export function VerifyEmailClient({ token }: { token: string | null }) {
  const [state, setState] = useState<VerifyState>(
    token ? { kind: "verifying" } : { kind: "idle" },
  );
  const [email, setEmail] = useState("");
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    verifyEmail(token).then(
      (user) => {
        if (!cancelled) setState({ kind: "success", user });
      },
      (caught) => {
        if (!cancelled) {
          setState({ kind: "error", message: describeError(caught) });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resending) return;
    setResendError(null);
    setResendMessage(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setResendError("Isi email akunmu dulu.");
      return;
    }
    setResending(true);
    try {
      const response = await resendVerification(trimmed);
      setResendMessage(response.message);
    } catch (caught) {
      setResendError(describeError(caught));
    } finally {
      setResending(false);
    }
  }

  const verifying = state.kind === "verifying";
  const success = state.kind === "success";

  return (
    <AuthPanel
      title={success ? "Email sudah dikonfirmasi!" : "Konfirmasi email"}
      description={
        success
          ? "Akunmu sudah aktif dan siap dipakai belajar."
          : "Buka tautan konfirmasi yang kami kirim ke emailmu. Kalau tautannya kedaluwarsa, minta tautan baru di sini."
      }
      footer={
        <>
          Sudah konfirmasi?{" "}
          <Link
            href="/login"
            className="font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
          >
            Masuk
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {verifying ? (
          <Notice tone="info" title="Sedang memeriksa" role="status">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin text-grape" />
              Memeriksa tautan konfirmasi emailmu...
            </span>
          </Notice>
        ) : null}

        {state.kind === "success" ? (
          <>
            <Notice tone="success" title="Akun aktif">
              <span className="inline-flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803d]" />
                {state.user.email} sudah dikonfirmasi. Sekarang kamu bisa masuk
                dan mulai belajar.
              </span>
            </Notice>
            <ButtonLink
              href="/login"
              size="lg"
              fullWidth
              className="rounded-2xl px-5 text-base"
            >
              Masuk sekarang
            </ButtonLink>
          </>
        ) : null}

        {state.kind === "error" ? (
          <Notice tone="danger" title="Konfirmasi gagal">
            <span className="inline-flex items-start gap-2">
              <XCircle className="mt-0.5 size-4 shrink-0 text-coral-deep" />
              {state.message}
            </span>
          </Notice>
        ) : null}

        {!verifying && !success ? (
          <form onSubmit={handleResend} className="space-y-4" noValidate>
            <p className="flex items-center gap-2 text-sm font-bold text-ink-soft">
              <RefreshCw className="size-4 text-grape" />
              Kirim ulang email konfirmasi
            </p>
            <TextField
              name="email"
              value={email}
              onChange={setEmail}
              isRequired
              className="w-full"
            >
              <Label className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <Mail className="size-4 text-grape" />
                Email terdaftar
              </Label>
              <Input
                type="email"
                autoComplete="email"
                placeholder="nama@contoh.com"
                className="h-12 w-full rounded-2xl border-2 border-line bg-white text-base text-ink shadow-none focus:border-grape"
              />
            </TextField>

            {resendMessage ? (
              <Notice tone="success" title="Terkirim">
                <span className="inline-flex items-start gap-2">
                  <MailCheck className="mt-0.5 size-4 shrink-0 text-[#15803d]" />
                  {resendMessage}
                </span>
              </Notice>
            ) : null}
            {resendError ? <Notice tone="danger">{resendError}</Notice> : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              isDisabled={resending}
              className="action-pop action-pop-grape min-h-12 rounded-2xl bg-grape px-5 text-base font-extrabold text-white"
            >
              {resending ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  Mengirim...
                </>
              ) : (
                <>
                  <RefreshCw className="size-5" />
                  Kirim ulang tautan
                </>
              )}
            </Button>
          </form>
        ) : null}
      </div>
    </AuthPanel>
  );
}
