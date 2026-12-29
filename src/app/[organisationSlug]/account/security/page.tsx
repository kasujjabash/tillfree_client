import type { Metadata } from "next";

import { SecurityScreen } from "@/features/account/components/security-screen";

export const metadata: Metadata = { title: "Sign-in & security" };

export default function Page() {
  return <SecurityScreen />;
}
