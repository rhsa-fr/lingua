"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Description, Input, Label, TextField } from "@heroui/react";

export function PasswordField({
  label = "Kata sandi",
  value,
  onChange,
  autoComplete,
  placeholder = "Masukkan kata sandi",
  description,
  minLength,
  name = "password",
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder?: string;
  description?: string;
  minLength?: number;
  name?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      name={name}
      value={value}
      onChange={onChange}
      isRequired
      className="w-full"
    >
      <Label className="flex items-center gap-1.5 text-sm font-bold text-ink">
        <KeyRound className="size-4 text-grape" />
        {label}
      </Label>
      <div className="relative">
        <Input
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={minLength}
          className="h-12 w-full rounded-2xl border-2 border-line bg-white pr-12 text-base text-ink shadow-none focus:border-grape"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-grape-soft hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
        >
          {visible ? (
            <EyeOff className="size-4.5" />
          ) : (
            <Eye className="size-4.5" />
          )}
        </button>
      </div>
      {description ? (
        <Description className="flex items-center gap-1.5 text-xs leading-relaxed text-ink-soft">
          <span className="inline-block size-1.5 rounded-full bg-grape" />
          {description}
        </Description>
      ) : null}
    </TextField>
  );
}
