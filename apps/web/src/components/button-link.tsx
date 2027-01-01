import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonVariants } from "@heroui/styles";
import { cn } from "@/lib/utils";

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?:
    | "primary"
    | "secondary"
    | "tertiary"
    | "outline"
    | "ghost"
    | "danger"
    | "danger-soft";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  tone?: "grape" | "sun" | "lime" | "coral" | "neutral";
};

const TONE_EDGE: Record<NonNullable<ButtonLinkProps["tone"]>, string> = {
  grape: "action-pop-grape",
  sun: "action-pop-sun",
  lime: "action-pop-lime",
  coral: "action-pop-coral",
  neutral: "",
};

/**
 * A Next.js Link that carries HeroUI's button styling plus the tactile
 * bottom-edge shadow used across Lingua controls.
 */
export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth = false,
  tone,
  className,
  ...props
}: ButtonLinkProps) {
  const resolvedTone =
    tone ?? (variant === "primary" ? "grape" : "neutral");

  return (
    <Link
      className={cn(
        buttonVariants({ variant, size, fullWidth }),
        "action-pop min-h-11 font-bold",
        TONE_EDGE[resolvedTone],
        className,
      )}
      {...props}
    />
  );
}
