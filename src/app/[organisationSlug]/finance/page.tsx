import type { Metadata } from "next";

import { FinanceScreen } from "@/features/finance/components/finance-screen";

export const metadata: Metadata = { title: "Finance" };

export default function FinancePage() {
  return <FinanceScreen />;
}
