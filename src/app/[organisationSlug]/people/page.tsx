import type { Metadata } from "next";

import { PeopleScreen } from "@/features/memberships/components/people-screen";

export const metadata: Metadata = { title: "Staff & Teams" };

export default function PeoplePage() {
  return <PeopleScreen />;
}
