import type { Metadata } from "next";
import { Suspense } from "react";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { AcceptInvitation } from "@/features/authentication/components/accept-invitation";

export const metadata: Metadata = { title: "Accept invitation" };

export default function AcceptInvitationPage() {
  return (
    <CenteredLayout>
      <Suspense>
        <AcceptInvitation />
      </Suspense>
    </CenteredLayout>
  );
}
