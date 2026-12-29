"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Spinner } from "@/components/feedback/spinner";
import { pill, TextField } from "@/components/forms/soft-fields";
import { isMockMode, legalUrl } from "@/config/env";
import { describeError, isApiError } from "@/lib/api/errors";
import { register as registerAccount } from "../api";
import { useAuth } from "../auth-provider";
import { FormAlert } from "./auth-panel";
import { CheckYourEmail } from "./check-your-email";
import { GoogleButton, OrDivider } from "./google-button";

/** Names what the password still needs, e.g. "Add a number or symbol · 12 to 20 characters." */
function passwordProblem(value: string): string | null {
  const missing = [
    !/[a-z]/.test(value) && "a lower case letter",
    !/[A-Z]/.test(value) && "an upper case letter",
    !/\d/.test(value) && "a number",
    !/[^A-Za-z0-9\s]/.test(value) && "a symbol",
  ].filter((m): m is string => Boolean(m));
  if (missing.length) return `Add ${new Intl.ListFormat("en-GB").format(missing)} · 12 to 20 characters.`;
  if (value.length < 12 || value.length > 20) return "Use 12 to 20 characters.";
  return null;
}

/** "772 640 118", "0772 640 118" or a full "+254 …" number, as E.164. */
const toE164 = (value: string) => {
  const digits = value.replace(/[^\d+]/g, "");
  return digits.startsWith("+") ? digits : `+256${digits.replace(/^(256|0)/, "")}`;
};

const schema = z.object({
  phone: z.string().refine((v) => /^\+[1-9]\d{8,14}$/.test(toE164(v)), "Enter a valid phone number."),
  full_name: z.string().trim().min(2, "Enter your full name."),
  email: z.email("Enter a valid email address."),
  password: z.string().superRefine((value, ctx) => {
    const message = passwordProblem(value);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
});
type Values = z.infer<typeof schema>;

export function SignUpForm() {
  const { signIn } = useAuth();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { phone: "", full_name: "", email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;
  const email = useWatch({ control: form.control, name: "email" });

  async function onSubmit({ phone, full_name, email, password }: Values) {
    setFormError(null);
    try {
      await registerAccount({ phone_e164: toE164(phone), full_name, email, password });
    } catch (error) {
      if (!isApiError(error) || !error.fieldErrors.length) return setFormError(describeError(error));
      for (const { field, message } of error.fieldErrors) {
        if (field === "phone_e164") form.setError("phone", { message });
        else if (field === "email" || field === "password" || field === "full_name") form.setError(field, { message });
        else setFormError(message);
      }
      return;
    }
    // The server wants the email confirmed before an organisation can be created.
    if (!isMockMode) return setSentTo(email);
    try {
      // RedirectIfAuthenticated opens the first setup step once status flips.
      await signIn({ email, password });
    } catch (error) {
      setFormError(describeError(error));
    }
  }

  if (sentTo) return <CheckYourEmail email={sentTo} />;

  return (
    <div className="m-auto w-full max-w-[448px] px-1 py-8">
      <h1 className="text-center font-display text-[30px] leading-[44px] font-semibold sm:text-[36px]">Create your account</h1>
      <p className="mt-5 text-center text-[14.5px] text-muted-foreground">You&apos;ll be the Organisation Owner. Invite your team later.</p>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-5">
        {formError && <FormAlert className="mb-5">{formError}</FormAlert>}
        <TextField
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="772 640 118"
          prefix={
            <>
              <UgandaFlag />
              +256
            </>
          }
          error={errors.phone?.message}
          {...form.register("phone")}
        />
        <div className="mt-5 grid gap-x-3 gap-y-5 sm:grid-cols-2">
          <TextField label="Full name" autoComplete="name" placeholder="Sarah Namuli" error={errors.full_name?.message} {...form.register("full_name")} />
          <TextField label="Work email" type="email" autoComplete="email" placeholder="you@example.com" valid={!errors.email && z.email().safeParse(email).success} error={errors.email?.message} {...form.register("email")} />
        </div>
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a password"
          className="mt-5"
          hint="At least 12 characters, no more than 20. Use upper and lower case, numbers and symbols."
          error={errors.password?.message}
          {...form.register("password")}
        />
        <button type="submit" disabled={isSubmitting} className={`${pill("primary", "lg")} mt-5`}>
          {isSubmitting && <Spinner size={16} className="text-current" />}
          {isSubmitting ? "Creating your account" : "Continue"}
        </button>
      </form>
      <p className="mt-5 text-center text-[14px] text-secondary-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton>Sign up with Google</GoogleButton>
      </div>
      <p className="mx-auto mt-5 max-w-[410px] text-center text-[12.5px] leading-[15px] text-muted-foreground">
        By signing up you confirm you have read and agree to the Tillfree{" "}
        {legalUrl ? (
          <a href={legalUrl} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
            Privacy Policy and Terms of Service.
          </a>
        ) : (
          <span className="font-semibold text-primary">Privacy Policy and Terms of Service.</span>
        )}
      </p>
    </div>
  );
}

function UgandaFlag() {
  return (
    <svg viewBox="0 0 24 18" className="h-4 w-[22px] rounded-[3px]" aria-hidden>
      {["#000", "#fcdc04", "#d90000", "#000", "#fcdc04", "#d90000"].map((fill, i) => (
        <rect key={i} y={i * 3} width="24" height="3" fill={fill} />
      ))}
      <circle cx="12" cy="9" r="3.6" fill="#fff" />
    </svg>
  );
}
