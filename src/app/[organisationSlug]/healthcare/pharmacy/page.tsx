import type { Metadata } from "next";

import { PharmacyScreen } from "@/features/healthcare/components/pharmacy-screen";

export const metadata: Metadata = { title: "Medicines & Delivery" };

export default function PharmacyPage() {
  return <PharmacyScreen />;
}
