import type { Metadata } from "next";
import { Suspense } from "react";

import { CenteredLayout } from "@/components/layout/centered-layout";
import { RequireAuth } from "@/features/authentication/require-auth";
import { OrganisationPicker } from "@/features/organisations/components/organisation-picker";

export const metadata: Metadata = { title: "Choose an organisation" };

export default function SelectOrganisationPage() {
  return (
    <RequireAuth>
      <CenteredLayout>
        <Suspense>
          <OrganisationPicker />
        </Suspense>
      </CenteredLayout>
    </RequireAuth>
  );
}
