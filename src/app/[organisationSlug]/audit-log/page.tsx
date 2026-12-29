import type { Metadata } from "next";

import { AuditLogScreen } from "@/features/administration/components/audit-log-screen";

export const metadata: Metadata = { title: "Audit log" };

export default function Page() {
  return <AuditLogScreen />;
}
