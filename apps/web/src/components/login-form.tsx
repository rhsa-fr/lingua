"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  LogIn,
  Mail,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { Notice } from "@/components/notice";
import { PasswordField } from "@/components/password-field";
import { useSession } from "@/components/session-provider";
import {
  ApiError,
  describeError,
  login,
  resendVerification,
} from "@/lib/api";

export function LoginForm() {
  const router = useRouter();
  const { setTokens } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setNeedsVerification(false);
    setResendMessage(null);
    setResendError(null);
    setLoading(true);
    try {
      const pair = await login({
        email: email.trim(),
        password,
        device_label: "web",
      });
      setTokens(pair);
      router.push("/dashboard");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setError("Email atau kata sandi salah. Periksa kembali lalu coba lagi.");
      } else if (
        caught instanceof ApiError &&
        caught.code === "email_not_verified"
      ) {
        setNeedsVerification(true);
        setError(
          "Emailmu belum dikonfirmasi. Cek kotak masuk email atau kirim ulang tautan konfirmasi.",
        );
      } else if (caught instanceof ApiError && caught.status === 429) {
        setError(
          caught.retryAfterSeconds
            ? `Terlalu banyak percobaan masuk. Coba lagi dalam ${caught.retryAfterSeconds} detik.`
            : "Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.",
        );
      } else {
        setError(describeError(caught));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resending) return;
    const trimmed = email.trim();
    setResendError(null);
    setResendMessage(null);
    if (!trimmed) {
      setResendError("Isi emailmu dulu agar tautan konfirmasi bisa dikirim.");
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

  return (
    <AuthPanel
      title="Masuk"
      description="Lanjutkan belajar dan lihat progres terakhirmu."
      footer={
        <>
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
          >
            Daftar
          </Link>
        </>
      }
    >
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

        <div className="space-y-2">
          <PasswordField
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-9 items-center rounded-full px-2 text-xs font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
            >
              Lupa kata sandi?
            </Link>
          </div>
        </div>

        {error ? (
          <Notice
            tone={needsVerification ? "warning" : "danger"}
            title={needsVerification ? "Email belum dikonfirmasi" : undefined}
          >
            {error}
          </Notice>
        ) : null}

        {needsVerification ? (
          <div className="rounded-2xl border-2 border-line bg-paper p-3.5">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              isDisabled={resending}
              onPress={handleResend}
              className="min-h-11 rounded-xl border-2 border-line bg-white font-bold text-ink"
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
        ) : null}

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
              <LogIn className="size-5" />
              Masuk
            </>
          )}
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold text-ink-soft">
          <CheckCircle2 className="size-3.5 text-[#15803d]" />
          Progres, poin, dan hari beruntun akan terbuka setelah masuk.
        </p>
      </form>
    </AuthPanel>
  );
}
