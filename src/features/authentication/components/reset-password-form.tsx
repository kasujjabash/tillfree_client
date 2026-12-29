"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LinkIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { describeError, isApiError } from "@/lib/api/errors";
import { confirmPasswordReset } from "../api";
import { useLinkToken } from "../link-token";
import { AuthPanel, FormAlert } from "./auth-panel";
import { NewPasswordFields, newPasswordSchema } from "./new-password-fields";

type Values = z.infer<typeof newPasswordSchema>;

const back = (
  <Link href="/sign-in" className="inline-flex items-center gap-1.5 text-foreground hover:underline">
    <ArrowLeft className="size-3.5" aria-hidden />
    Back to sign in
  </Link>
);

/** Landing page for the emailed reset link: /reset-password#token=… */
export function ResetPasswordForm() {
  const token = useLinkToken();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });

  if (token === null) return <FullPageLoader label="Loading" />;
  if (!token || linkInvalid) {
    return (
      <AuthPanel title="This link has expired" footer={back}>
        <div className="flex gap-3">
          <LinkIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-body text-muted-foreground">
            Reset links work once and expire after 30 minutes. Ask for a new one and use the latest email.
          </p>
        </div>
        <Button asChild className="mt-6 w-full" size="lg">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </AuthPanel>
    );
  }

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      await confirmPasswordReset({ token: token!, new_password: values.password });
      router.replace("/sign-in?reason=password_reset");
    } catch (error) {
      if (isApiError(error) && ["token_invalid", "invalid_token"].includes(error.code)) return setLinkInvalid(true);
      const fe = isApiError(error) ? error.fieldErrors.find((f) => f.field === "new_password") : undefined;
      if (fe) form.setError("password", { message: fe.message });
      else setFormError(describeError(error));
    }
  }

  return (
    <AuthPanel title="Choose a new password" description="You'll be signed out on every other device." footer={back}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-5">
          {formError && <FormAlert>{formError}</FormAlert>}
          <NewPasswordFields control={form.control} />
          <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner size={16} className="text-current" />}
            Save new password
          </Button>
        </FieldGroup>
      </form>
    </AuthPanel>
  );
}
