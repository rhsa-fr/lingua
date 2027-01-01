"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, LogIn, Mail } from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { AuthPanel } from "@/components/auth-panel";
import { Notice } from "@/components/notice";
import { PasswordField } from "@/components/password-field";
import { useSession } from "@/components/session-provider";
import { ApiError, describeError, login } from "@/lib/api";

export function LoginForm() {
  const router = useRouter();
  const { setTokens } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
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
        setError("Email atau password salah. Periksa kembali lalu coba lagi.");
      } else if (caught instanceof ApiError && caught.status === 429) {
        setError(
          "Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.",
        );
      } else {
        setError(describeError(caught));
      }
    } finally {
      setLoading(false);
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
      <form onSubmit={handleSubmit} className="space-y-5">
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
          autoComplete="current-password"
          placeholder="Masukkan password"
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
              <LogIn className="size-5" />
              Masuk
            </>
          )}
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold text-ink-soft">
          <CheckCircle2 className="size-3.5 text-[#15803d]" />
          Progres, XP, dan streak akan terbuka setelah masuk.
        </p>
      </form>
    </AuthPanel>
  );
}
