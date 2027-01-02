"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { PasswordField } from "@/components/password-field";
import { useSession } from "@/components/session-provider";
import { ApiError, describeError, resetPassword } from "@/lib/api";

export function ResetPasswordForm({ token }: { token: string | null }) {
  const { clearSession } = useSession();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !token) return;
    setError(null);
    setExpired(false);
    if (password.length < 12) {
      setError("Kata sandi baru minimal 12 karakter.");
      return;
    }
    if (password !== confirm) {
      setError("Ulangi kata sandi baru belum sama.");
      return;
    }
    setLoading(true);
    try {
      await resetPassword({ token, new_password: password });
      clearSession();
      setDone(true);
    } catch (caught) {
      if (
        caught instanceof ApiError &&
        (caught.code === "token_expired" || caught.code === "invalid_token")
      ) {
        setExpired(true);
      }
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPanel
      title={done ? "Kata sandi diperbarui" : "Kata sandi baru"}
      description={
        done
          ? "Semua perangkat lain sudah otomatis keluar untuk menjaga akunmu."
          : "Buat kata sandi baru yang kuat. Setelah berhasil, perangkat lain otomatis keluar."
      }
      footer={
        <>
          Kembali ke{" "}
          <Link
            href="/login"
            className="font-bold text-grape underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
          >
            halaman masuk
          </Link>
        </>
      }
    >
      {!token ? (
        <div className="space-y-5">
          <Notice tone="warning" title="Tautan tidak lengkap">
            Alamat ini tidak memuat kode atur ulang. Buka tautan langsung dari
            email atau minta tautan baru.
          </Notice>
          <ButtonLink
            href="/forgot-password"
            fullWidth
            className="rounded-2xl px-5 text-base"
          >
            Minta tautan baru
          </ButtonLink>
        </div>
      ) : done ? (
        <div className="space-y-5">
          <Notice tone="success" title="Berhasil">
            <span className="inline-flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803d]" />
              Kata sandi baru sudah aktif. Masuk lagi dengan kata sandi
              tersebut.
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
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4.5" noValidate>
          <PasswordField
            label="Kata sandi baru"
            name="new_password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder="Minimal 12 karakter"
            minLength={12}
            description="Minimal 12 karakter. Hindari kata sandi yang mudah ditebak."
          />
          <PasswordField
            label="Ulangi kata sandi baru"
            name="confirm_password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            placeholder="Tulis ulang kata sandi baru"
            minLength={12}
          />

          {error ? (
            <Notice
              tone={expired ? "warning" : "danger"}
              title={expired ? "Tautan tidak berlaku" : undefined}
            >
              <span className="inline-flex items-start gap-2">
                {expired ? (
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#b45309]" />
                ) : null}
                <span>
                  {error}
                  {expired ? (
                    <>
                      {" "}
                      <Link
                        href="/forgot-password"
                        className="font-bold text-grape underline-offset-4 hover:underline"
                      >
                        Minta tautan baru
                      </Link>
                      .
                    </>
                  ) : null}
                </span>
              </span>
            </Notice>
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
                Menyimpan...
              </>
            ) : (
              <>
                <KeyRound className="size-5" />
                Simpan kata sandi
              </>
            )}
          </Button>

          <p className="flex items-start justify-center gap-1.5 text-center text-[11px] font-semibold text-ink-soft">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-grape" />
            Tautan ini hanya berlaku sekali pakai dan punya masa berlaku.
          </p>
        </form>
      )}
    </AuthPanel>
  );
}
