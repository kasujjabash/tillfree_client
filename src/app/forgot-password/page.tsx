import type { Metadata } from "next";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { ForgotPasswordForm } from "@/features/authentication/components/forgot-password-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <CenteredLayout>
      <ForgotPasswordForm />
    </CenteredLayout>
  );
}
