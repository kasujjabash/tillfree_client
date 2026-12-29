import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { RequireAuth } from "@/features/authentication/require-auth";
import { OrganisationPicker } from "@/features/organisations/components/organisation-picker";

export const metadata: Metadata = { title: "Choose an organisation" };

export default function SelectOrganisationPage() {
  return (
    <RequireAuth>
      <CenteredLayout>
        <Suspense fallback={<FullPageLoader label="Loading" />}>
          <OrganisationPicker />
        </Suspense>
      </CenteredLayout>
    </RequireAuth>
  );
}
