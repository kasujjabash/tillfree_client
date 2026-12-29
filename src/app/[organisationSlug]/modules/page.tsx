import type { Metadata } from "next";

import { ModulesScreen } from "@/features/administration/components/modules-screen";

export const metadata: Metadata = { title: "Modules" };

export default function Page() {
  return <ModulesScreen />;
}
