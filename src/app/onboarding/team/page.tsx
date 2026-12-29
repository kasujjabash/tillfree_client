import type { Metadata } from "next";

import { TeamStep } from "@/features/onboarding/components/team-step";

export const metadata: Metadata = { title: "Invite your team" };

export default function TeamPage() {
  return <TeamStep />;
}
