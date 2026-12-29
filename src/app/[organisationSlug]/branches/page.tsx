import type { Metadata } from "next";

import { BranchesScreen } from "@/features/administration/components/branches-screen";

export const metadata: Metadata = { title: "Branches & Departments" };

export default function Page() {
  return <BranchesScreen />;
}
