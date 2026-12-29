import type { Metadata } from "next";

import { SubscriptionScreen } from "@/features/administration/components/subscription-screen";

export const metadata: Metadata = { title: "Subscription" };

export default function Page() {
  return <SubscriptionScreen />;
}
