"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api/client";
import { describeError, isApiError } from "@/lib/api/errors";
import { Spinner } from "./spinner";
import { EmptyState, StateAction } from "./states";

/**
 * Staff who are not owners prove it's them with a code sent by email, once on
 * each browser every 30 days. What was refused loads as soon as the code is accepted.
 */
export function EmailCodeForm({ className, size }: { className?: string; size?: "inline" | "page" }) {
  const queryClient = useQueryClient();
  const id = useId();
  const [code, setCode] = useState("");
  const send = useMutation({ mutationFn: () => apiRequest<{ sent_to: string }>("/me/email-code/send/", { method: "POST" }), onSuccess: () => verify.reset() });
  const verify = useMutation({
    mutationFn: (value: string) => apiRequest<void>("/me/email-code/verify/", { method: "POST", body: { code: value } }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const error = verify.error ?? send.error;

  if (!send.data) {
    return (
      <EmptyState
        icon={MailCheck}
        title="Check it's you"
        description="Before patient information opens on this device, we'll email you a short code. We then remember this device for 30 days."
        className={className}
        size={size}
        action={
          <div className="flex flex-col items-center gap-3">
            <StateAction variant="default" onClick={() => send.mutate()} disabled={send.isPending}>
              {send.isPending ? <Spinner size={16} className="text-current" /> : <MailCheck aria-hidden />}
              Email me a code
            </StateAction>
            {error && <ErrorLine>{describeError(error)}</ErrorLine>}
          </div>
        }
      />
    );
  }

  return (
    <EmptyState
      icon={MailCheck}
      title="Enter your code"
      description={
        <>
          We sent 6 numbers to <span className="font-medium break-all text-foreground">{send.data.sent_to}</span>. Check your spam folder too.
        </>
      }
      className={className}
      size={size}
      action={
        <form
          className="flex flex-col items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            verify.mutate(code);
          }}
        >
          <label htmlFor={id} className="sr-only">
            6-digit code
          </label>
          <Input
            id={id}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={Boolean(error)}
            className="h-12 w-48 text-center text-[20px] font-semibold tracking-[0.25em] tabular-nums md:text-[20px]"
          />
          {error && <ErrorLine>{isApiError(error) && error.status === 400 ? "That code isn't right or has expired. Check it, or get a new one." : describeError(error)}</ErrorLine>}
          <StateAction type="submit" variant="default" className="w-48" disabled={code.replace(/\s/g, "").length !== 6 || verify.isPending || verify.isSuccess}>
            {(verify.isPending || verify.isSuccess) && <Spinner size={16} className="text-current" />}
            Continue
          </StateAction>
          <Button
            type="button"
            variant="link"
            disabled={send.isPending}
            onClick={() => {
              setCode("");
              send.mutate();
            }}
          >
            Send a new code
          </Button>
        </form>
      }
    />
  );
}

const ErrorLine = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="max-w-xs text-body text-destructive">
    {children}
  </p>
);
