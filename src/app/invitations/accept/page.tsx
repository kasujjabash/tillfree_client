import type { Metadata } from "next";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { AcceptInvitation } from "@/features/authentication/components/accept-invitation";

export const metadata: Metadata = { title: "Accept invitation" };

/** Address used in the server's emails. */
export default function EmailedInvitationPage() {
  return (
    <CenteredLayout>
      <AcceptInvitation />
    </CenteredLayout>
  );
}
