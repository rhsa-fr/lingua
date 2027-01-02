import type { Metadata } from "next";
import { VerifyEmailClient } from "@/components/verify-email-client";

export const metadata: Metadata = {
  title: "Konfirmasi email",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const value = Array.isArray(token) ? (token[0] ?? null) : (token ?? null);
  return <VerifyEmailClient token={value} />;
}
