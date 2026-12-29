import type { Metadata } from "next";

import { PurchaseOrdersScreen } from "@/features/business/components/purchase-orders-screen";

export const metadata: Metadata = { title: "Purchase orders" };

export default function PurchaseOrdersPage() {
  return <PurchaseOrdersScreen />;
}
