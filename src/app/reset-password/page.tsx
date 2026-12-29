import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { ResetPasswordForm } from "@/features/authentication/components/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <CenteredLayout>
      <Suspense fallback={<FullPageLoader label="Loading" />}>
        <ResetPasswordForm />
      </Suspense>
    </CenteredLayout>
  );
}
