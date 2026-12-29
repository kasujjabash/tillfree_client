import type { Metadata } from "next";

import { BillingScreen } from "@/features/healthcare/components/billing-screen";

export const metadata: Metadata = { title: "Billing" };

export default function BillingPage() {
  return <BillingScreen />;
}
