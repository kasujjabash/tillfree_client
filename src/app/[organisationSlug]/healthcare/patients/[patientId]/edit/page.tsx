import type { Metadata } from "next";

import { EditPatientScreen } from "@/features/healthcare/components/patient-form-screen";

export const metadata: Metadata = { title: "Edit patient" };

export default async function EditPatientPage({ params }: PageProps<"/[organisationSlug]/healthcare/patients/[patientId]/edit">) {
  const { patientId } = await params;
  return <EditPatientScreen id={patientId} />;
}
