import type { Metadata } from "next";

import { RolesScreen } from "@/features/administration/components/roles-screen";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function Page() {
  return <RolesScreen />;
}
