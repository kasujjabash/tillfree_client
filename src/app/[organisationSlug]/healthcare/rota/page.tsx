import type { Metadata } from "next";

import { RotaScreen } from "@/features/healthcare/components/rota-screen";

export const metadata: Metadata = { title: "Staff Scheduling" };

export default function RotaPage() {
  return <RotaScreen />;
}
