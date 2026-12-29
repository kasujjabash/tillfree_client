import type { Metadata } from "next";

import { OutpatientsScreen } from "@/features/healthcare/components/outpatients-screen";

export const metadata: Metadata = { title: "Outpatients" };

export default function OutpatientsPage() {
  return <OutpatientsScreen />;
}
