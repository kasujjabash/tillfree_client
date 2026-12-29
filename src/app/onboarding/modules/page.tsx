import type { Metadata } from "next";

import { ModulesStep } from "@/features/onboarding/components/modules-step";

export const metadata: Metadata = { title: "Choose modules" };

export default function ModulesPage() {
  return <ModulesStep />;
}
