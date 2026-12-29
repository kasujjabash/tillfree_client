import type { Metadata } from "next";

import { SuppliersScreen } from "@/features/business/components/suppliers-screen";

export const metadata: Metadata = { title: "Suppliers" };

export default function SuppliersPage() {
  return <SuppliersScreen />;
}
