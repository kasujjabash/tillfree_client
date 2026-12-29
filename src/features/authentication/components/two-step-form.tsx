"use client";

import { useState } from "react";

import { Spinner } from "@/components/feedback/spinner";
import { pill, TextField } from "@/components/forms/soft-fields";
import { describeError, isApiError } from "@/lib/api/errors";
import { useAuth } from "../auth-provider";
import { FormAlert } from "./auth-panel";

/** Second step of signing in, for accounts with two-step verification. */
export function TwoStepForm({ mfaToken, onRestart }: { mfaToken: string; onRestart: (message?: string) => void }) {
  const { completeTwoStep } = useAuth();
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = code.replace(/\s/g, "");
    if (recovery ? clean.length < 6 : !/^\d{6}$/.test(clean)) return setError(recovery ? "Enter one of your recovery codes." : "Enter the 6-digit code.");
    setError(undefined);
    setSubmitting(true);
    try {
      await completeTwoStep(mfaToken, clean);
    } catch (err) {
      setSubmitting(false);
      if (isApiError(err) && err.code === "invalid_token") return onRestart("That took too long. Sign in again.");
      setError(isApiError(err) && err.status === 400 ? "That code isn't right. Try the newest one." : describeError(err));
    }
  }

  return (
    <div className="m-auto w-full max-w-[428px] px-1 py-8">
      <h1 className="text-center font-display text-[30px] leading-[44px] font-semibold sm:text-[36px]">Enter your code</h1>
      <p className="mt-5 text-center text-[14.5px] text-muted-foreground">
        {recovery ? "Use one of the recovery codes you saved. Each works once." : "Open your authenticator app and enter the code for Tillfree."}
      </p>
      <form onSubmit={submit} noValidate className="mt-5">
        {error && <FormAlert className="mb-5">{error}</FormAlert>}
        <TextField
          key={String(recovery)}
          label={recovery ? "Recovery code" : "6-digit code"}
          autoComplete="one-time-code"
          inputMode={recovery ? "text" : "numeric"}
          placeholder={recovery ? "abcde-12345" : "123456"}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button type="submit" disabled={submitting} className={`${pill("primary", "lg")} mt-5`}>
          {submitting && <Spinner size={16} className="text-current" />}
          {submitting ? "Checking" : "Sign in"}
        </button>
      </form>
      <div className="mt-5 flex justify-between text-[13.5px] font-semibold text-primary">
        <button
          type="button"
          className="hover:underline"
          onClick={() => {
            setRecovery(!recovery);
            setCode("");
            setError(undefined);
          }}
        >
          {recovery ? "Use my authenticator app" : "Use a recovery code"}
        </button>
        <button type="button" className="hover:underline" onClick={() => onRestart()}>
          Back to sign in
        </button>
      </div>
    </div>
  );
}
