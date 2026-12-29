import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { SplitLayout } from "@/components/layout/split-layout";
import { SignUpForm } from "@/features/authentication/components/sign-up-form";
import { RedirectIfAuthenticated } from "@/features/authentication/require-auth";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  return (
    <Suspense fallback={<FullPageLoader label="Loading" />}>
      <RedirectIfAuthenticated to="/onboarding">
        <SplitLayout stage="account">
          <SignUpForm />
        </SplitLayout>
      </RedirectIfAuthenticated>
    </Suspense>
  );
}
