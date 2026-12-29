import type { Metadata } from "next";

import { ReadyScreen } from "@/features/onboarding/components/ready-screen";

export const metadata: Metadata = { title: "Your workspace is ready" };

export default function ReadyPage() {
  return <ReadyScreen />;
}
