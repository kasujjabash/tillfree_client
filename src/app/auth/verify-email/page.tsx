import type { Metadata } from "next";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { ConfirmEmail } from "@/features/authentication/components/confirm-email";

export const metadata: Metadata = { title: "Confirm your email" };

/** Address used in the server's emails. */
export default function VerifyEmailPage() {
  return (
    <CenteredLayout>
      <ConfirmEmail purpose="account" />
    </CenteredLayout>
  );
}
