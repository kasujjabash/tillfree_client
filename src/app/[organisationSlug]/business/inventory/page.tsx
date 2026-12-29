import type { Metadata } from "next";

import { InventoryScreen } from "@/features/business/components/inventory-screen";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return <InventoryScreen />;
}
