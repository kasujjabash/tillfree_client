"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { safeNextPath } from "./api";
import { useAuth } from "./auth-provider";

/**
 * Client-side route guard. It only decides what to *render*; it is not a
 * security boundary. Every API call is authenticated and authorised by Django,
 * so a bypassed guard yields empty, failing screens rather than data.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status, endReason } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "unauthenticated") return;
    const next = encodeURIComponent(pathname);
    if (endReason === "signed_out") router.replace("/sign-in");
    else if (endReason === "expired") router.replace(`/sign-in?reason=session_expired&next=${next}`);
    else router.replace(`/sign-in?next=${next}`);
  }, [status, endReason, router, pathname]);

  if (status !== "authenticated") return <FullPageLoader label="Checking your session" />;
  return <>{children}</>;
}

/**
 * Inverse guard for sign-in pages: signed-in users skip straight to their
 * workspace, honouring a safe `next` parameter. This is the only redirect after
 * sign-in, so it must respect `next` (a second redirect would race it).
 */
export function RedirectIfAuthenticated({ to, children }: { to: string; children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const destination = safeNextPath(useSearchParams().get("next")) ?? to;

  useEffect(() => {
    if (status === "authenticated") router.replace(destination);
  }, [status, router, destination]);

  if (status === "loading" || status === "authenticated") return <FullPageLoader label="Checking your session" />;
  return <>{children}</>;
}
