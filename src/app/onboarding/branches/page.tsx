import type { Metadata } from "next";

import { BranchesStep } from "@/features/onboarding/components/branches-step";

export const metadata: Metadata = { title: "Branches and departments" };

export default function BranchesPage() {
  return <BranchesStep />;
}
