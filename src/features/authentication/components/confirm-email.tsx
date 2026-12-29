"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { Button } from "@/components/ui/button";
import { describeError, isApiError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-keys";
import { confirmEmailChange, verifyEmail } from "../api";
import { useAuth } from "../auth-provider";
import { useLinkToken } from "../link-token";
import { AuthPanel } from "./auth-panel";

/** Landing page for the links that confirm a new account's email, or a changed one. */
export function ConfirmEmail({ purpose }: { purpose: "account" | "change" }) {
  const token = useLinkToken();
  const { status, refreshUser } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const confirm = useMutation({ mutationFn: purpose === "account" ? verifyEmail : confirmEmailChange });
  const { mutate } = confirm;

  // The token works once, so it must be sent once, even when React runs effects twice in development.
  const sent = useRef(false);
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    mutate(token);
  }, [token, mutate]);

  useEffect(() => {
    if (!confirm.isSuccess || status === "loading") return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.me.all });
    if (status === "unauthenticated") return router.replace(`/sign-in?reason=${purpose === "account" ? "email_confirmed" : "email_changed"}`);
    // The account was read before it was confirmed. If this fails, the next page reads it again.
    void refreshUser()
      .catch(() => null)
      .then(() => router.replace("/select-organisation"));
  }, [confirm.isSuccess, status, router, purpose, queryClient, refreshUser]);

  if (token === "" || confirm.isError) {
    const expired = !isApiError(confirm.error) || confirm.error.status === 400;
    return (
      <AuthPanel
        title={expired ? "This link can't be used" : "Something went wrong"}
        footer={
          <Link href="/sign-in" className="inline-flex items-center gap-1.5 text-foreground hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to sign in
          </Link>
        }
      >
        <p className="text-body text-muted-foreground">
          {expired ? "It has expired or was already used. If your email is already confirmed, just sign in." : describeError(confirm.error)}
        </p>
        {!expired && token && (
          <Button size="lg" className="mt-6 w-full" onClick={() => mutate(token)}>
            Try again
          </Button>
        )}
      </AuthPanel>
    );
  }
  return <FullPageLoader label="Confirming your email" />;
}
