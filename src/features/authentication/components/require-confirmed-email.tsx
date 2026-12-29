"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/feedback/spinner";
import { pill } from "@/components/forms/soft-fields";
import { SplitLayout } from "@/components/layout/split-layout";
import { describeError } from "@/lib/api/errors";
import { useAuth, useCurrentUser } from "../auth-provider";
import { CheckYourEmail } from "./check-your-email";

/**
 * The server creates organisations only for confirmed accounts. Asking here
 * saves people from filling in every setup step and being refused at the last.
 */
export function RequireConfirmedEmail({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  if (user.email_verified) return <>{children}</>;
  return (
    <SplitLayout stage="account">
      <CheckYourEmail email={user.email} action={<ConfirmedButton />} />
    </SplitLayout>
  );
}

const NOT_YET = "email-not-confirmed";

function ConfirmedButton() {
  const { refreshUser } = useAuth();
  const check = useMutation({
    mutationFn: refreshUser,
    onSuccess: (user) => {
      if (!user.email_verified) toast.warning("Your email isn't confirmed yet", { id: NOT_YET, description: "Open the link in the newest email." });
    },
    onError: (error) => toast.error(describeError(error)),
  });

  // The link usually opens in another tab: look again when this one comes back.
  useEffect(() => {
    const onFocus = () => void refreshUser().catch(() => null);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      toast.dismiss(NOT_YET);
    };
  }, [refreshUser]);

  return (
    <button type="button" onClick={() => check.mutate()} disabled={check.isPending} className={`${pill("primary", "lg")} mt-6`}>
      {check.isPending && <Spinner size={16} className="text-current" />}
      I&apos;ve confirmed my email
    </button>
  );
}
