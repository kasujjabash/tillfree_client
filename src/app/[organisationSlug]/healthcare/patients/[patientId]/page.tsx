import type { Metadata } from "next";

import { PatientProfile } from "@/features/healthcare/components/patient-profile";

export const metadata: Metadata = { title: "Patient" };

export default async function PatientPage({ params }: PageProps<"/[organisationSlug]/healthcare/patients/[patientId]">) {
  const { patientId } = await params;
  return <PatientProfile key={patientId} id={patientId} />;
}
