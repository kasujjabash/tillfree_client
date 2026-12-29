import type { Metadata } from "next";

import { InpatientsScreen } from "@/features/healthcare/components/inpatients-screen";

export const metadata: Metadata = { title: "Inpatients" };

export default function InpatientsPage() {
  return <InpatientsScreen />;
}
