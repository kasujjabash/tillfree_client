"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Spinner } from "@/components/feedback/spinner";
import { pill, TextField } from "@/components/forms/soft-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { describeError, isApiError } from "@/lib/api/errors";
import { useAuth } from "../auth-provider";
import { FormAlert } from "./auth-panel";
import { GoogleButton, OrDivider } from "./google-button";
import { TwoStepForm } from "./two-step-form";

const schema = z.object({
  identifier: z
    .string()
    .trim()
    .refine((v) => z.email().safeParse(v).success || /^\+?[0-9 ()-]{7,20}$/.test(v), "Enter a valid email address or phone number."),
  password: z.string().min(1, "Enter your password."),
  remember: z.boolean(),
});
type Values = z.infer<typeof schema>;

const REASONS: Record<string, { tone: "success" | "warning"; text: string }> = {
  session_expired: { tone: "warning", text: "Your session ended. Sign in again to continue where you left off." },
  password_reset: { tone: "success", text: "Your password was changed. Sign in with your new password." },
  invitation_accepted: { tone: "success", text: "Your account is ready. Sign in to start working with your team." },
  email_confirmed: { tone: "success", text: "Your email is confirmed. Sign in to set up your organisation." },
  email_changed: { tone: "success", text: "Your new email is confirmed. Sign in with it from now on." },
};

export function SignInForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const reason = REASONS[useSearchParams().get("reason") ?? ""];
  const [formError, setFormError] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: "", password: "", remember: true },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      // RedirectIfAuthenticated navigates (to `next` when present) once status flips.
      const next = await signIn({ email: values.identifier, password: values.password, remember_me: values.remember });
      if (next.mfa_token) setMfaToken(next.mfa_token);
      // A temporary password only opens the page where they choose their own.
      if (next.invitation_token) router.push(`/accept-invitation#token=${encodeURIComponent(next.invitation_token)}`);
    } catch (error) {
      // Same message whether the account exists or not.
      setFormError(
        isApiError(error) && (error.code === "invalid_credentials" || error.status === 400)
          ? "Those sign-in details don't match. Check them and try again."
          : describeError(error),
      );
      form.setFocus("password");
    }
  }

  if (mfaToken) {
    return (
      <TwoStepForm
        mfaToken={mfaToken}
        onRestart={(message) => {
          setMfaToken(null);
          setFormError(message ?? null);
          form.setValue("password", "");
        }}
      />
    );
  }

  return (
    <div className="m-auto w-full max-w-[428px] px-1 py-8">
      <h1 className="text-center font-display text-[30px] leading-[44px] font-semibold sm:text-[36px]">Welcome back</h1>
      <p className="mt-5 text-center text-[14.5px] text-muted-foreground">Sign in to your Tillfree workspace</p>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-5">
        {(formError || reason) && (
          <FormAlert tone={formError ? "danger" : reason?.tone} className="mb-5">
            {formError ?? reason?.text}
          </FormAlert>
        )}
        <TextField label="Email or phone number" autoComplete="username" placeholder="you@example.com" error={errors.identifier?.message} {...form.register("identifier")} />
        <TextField label="Password" type="password" autoComplete="current-password" placeholder="Enter your password" className="mt-5" error={errors.password?.message} {...form.register("password")} />
        <div className="mt-5 flex items-center justify-between text-[13.5px]">
          <label className="flex items-center gap-2 text-secondary-foreground">
            <Controller name="remember" control={form.control} render={({ field }) => <Checkbox ref={field.ref} checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} onBlur={field.onBlur} />} />
            Keep me signed in
          </label>
          <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <button type="submit" disabled={isSubmitting} className={`${pill("primary", "lg")} mt-4`}>
          {isSubmitting && <Spinner size={16} className="text-current" />}
          {isSubmitting ? "Signing in" : "Sign in"}
        </button>
      </form>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton>Continue with Google</GoogleButton>
      </div>
      <p className="mt-5 text-center text-[14px] text-secondary-foreground">
        New to Tillfree?{" "}
        <Link href="/sign-up" className="font-semibold text-primary hover:underline">
          Create an organisation
        </Link>
      </p>
    </div>
  );
}
