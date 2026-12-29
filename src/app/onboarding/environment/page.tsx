import type { Metadata } from "next";

import { EnvironmentStep } from "@/features/onboarding/components/environment-step";

export const metadata: Metadata = { title: "Operating environment" };

export default function EnvironmentPage() {
  return <EnvironmentStep />;
}
