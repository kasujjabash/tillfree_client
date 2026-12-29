import type { Metadata } from "next";

import { ReportView } from "@/features/reports/components/report-view";

export const metadata: Metadata = { title: "Report" };

export default function Page() {
  return <ReportView />;
}
