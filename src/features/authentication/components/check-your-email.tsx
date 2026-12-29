"use client";

import { useMutation } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import Link from "next/link";

import { Spinner } from "@/components/feedback/spinner";
import { pill } from "@/components/forms/soft-fields";
import { describeError } from "@/lib/api/errors";
import { resendVerification } from "../api";
import { FormAlert } from "./auth-panel";

/** After sign-up: setup opens once the emailed link is used. `action` replaces the link to sign in. */
export function CheckYourEmail({ email, action }: { email: string; action?: React.ReactNode }) {
  const resend = useMutation({ mutationFn: () => resendVerification(email) });
  return (
    <div className="m-auto w-full max-w-[428px] px-1 py-8 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-subtle text-primary">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-[30px] leading-[44px] font-semibold">Check your email</h1>
      <p className="mt-3 text-[14.5px] text-muted-foreground">
        We sent a link to <span className="font-medium text-foreground">{email}</span>. Open it to confirm your email, then {action ? "come back" : "sign in"} to set up your organisation.
      </p>
      {resend.isSuccess && (
        <FormAlert tone="success" className="mt-5">
          Sent again. Use the newest email.
        </FormAlert>
      )}
      {resend.isError && <FormAlert className="mt-5">{describeError(resend.error)}</FormAlert>}
      {action ?? (
        <Link href="/sign-in" className={`${pill("primary", "lg")} mt-6`}>
          Go to sign in
        </Link>
      )}
      <button type="button" onClick={() => resend.mutate()} disabled={resend.isPending} className="mt-5 inline-flex items-center gap-2 text-[13.5px] font-semibold text-primary hover:underline">
        {resend.isPending && <Spinner size={14} />}
        Send the email again
      </button>
    </div>
  );
}
