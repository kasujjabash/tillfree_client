import type { Metadata } from "next";

import { LaboratoryScreen } from "@/features/healthcare/components/laboratory-screen";

export const metadata: Metadata = { title: "Laboratory" };

export default function LaboratoryPage() {
  return <LaboratoryScreen />;
}
