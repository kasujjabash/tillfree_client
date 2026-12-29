import type { Metadata } from "next";

import { OrganisationStep } from "@/features/onboarding/components/organisation-step";

export const metadata: Metadata = { title: "Your organisation" };

export default function OrganisationPage() {
  return <OrganisationStep />;
}
