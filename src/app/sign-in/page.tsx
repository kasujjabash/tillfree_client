import type { Metadata } from "next";
import { Suspense } from "react";

import { SplitLayout } from "@/components/layout/split-layout";
import { SignInForm } from "@/features/authentication/components/sign-in-form";
import { RedirectIfAuthenticated } from "@/features/authentication/require-auth";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Suspense>
      <RedirectIfAuthenticated to="/select-organisation">
        <SplitLayout stage="sign-in">
          <SignInForm />
        </SplitLayout>
      </RedirectIfAuthenticated>
    </Suspense>
  );
}
