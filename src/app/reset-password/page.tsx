import type { Metadata } from "next";
import { Suspense } from "react";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { ResetPasswordForm } from "@/features/authentication/components/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <CenteredLayout>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </CenteredLayout>
  );
}
