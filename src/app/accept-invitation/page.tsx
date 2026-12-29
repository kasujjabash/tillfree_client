import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { AcceptInvitation } from "@/features/authentication/components/accept-invitation";

export const metadata: Metadata = { title: "Accept invitation" };

export default function AcceptInvitationPage() {
  return (
    <CenteredLayout>
      <Suspense fallback={<FullPageLoader label="Loading" />}>
        <AcceptInvitation />
      </Suspense>
    </CenteredLayout>
  );
}
