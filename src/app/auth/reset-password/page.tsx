import type { Metadata } from "next";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { ResetPasswordForm } from "@/features/authentication/components/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

/** Address used in the server's emails. */
export default function EmailedResetPasswordPage() {
  return (
    <CenteredLayout>
      <ResetPasswordForm />
    </CenteredLayout>
  );
}
