"use client";

import { Check, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { type Control, Controller, type FieldValues, type Path, useWatch } from "react-hook-form";
import { z } from "zod";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

/** Password rules shown to the person as a checklist while they type. Django re-validates. */
export const PASSWORD_RULES = [
  { label: "At least 12 characters", test: (v: string) => v.length >= 12 },
  { label: "Upper and lower case letters", test: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { label: "A number and a symbol", test: (v: string) => /\d/.test(v) && /[^A-Za-z0-9\s]/.test(v) },
] as const;

export const newPasswordSchema = z
  .object({
    password: z.string().refine((v) => PASSWORD_RULES.every((r) => r.test(v)), "Choose a password that meets every rule."),
    confirm: z.string().min(1, "Type the password again."),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match." });

export function NewPasswordFields<T extends FieldValues & { password: string; confirm: string }>({ control }: { control: Control<T> }) {
  const [show, setShow] = useState(false);
  const password = (useWatch({ control, name: "password" as Path<T> }) as string | undefined) ?? "";

  const toggle = (
    <InputGroupAddon align="inline-end">
      <InputGroupButton size="icon-xs" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide passwords" : "Show passwords"} aria-pressed={show}>
        {show ? <EyeOff /> : <Eye />}
      </InputGroupButton>
    </InputGroupAddon>
  );

  return (
    <>
      <Controller
        name={"password" as Path<T>}
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="new-password">New password</FieldLabel>
            <InputGroup className="h-9">
              <InputGroupInput
                {...field}
                id="new-password"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
                aria-describedby="password-rules"
              />
              {toggle}
            </InputGroup>
            <ul id="password-rules" className="mt-1 space-y-1 text-meta">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(password);
                return (
                  <li key={rule.label} className={cn("flex items-center gap-1.5", ok ? "text-success" : "text-muted-foreground")}>
                    <Check className={cn("size-3.5", !ok && "opacity-30")} aria-hidden />
                    {rule.label}
                    <span className="sr-only">{ok ? "(met)" : "(not met yet)"}</span>
                  </li>
                );
              })}
            </ul>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Controller
        name={"confirm" as Path<T>}
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
            <InputGroup className="h-9">
              <InputGroupInput {...field} id="confirm-password" type={show ? "text" : "password"} autoComplete="new-password" aria-invalid={fieldState.invalid} />
            </InputGroup>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </>
  );
}
