import type { Metadata } from "next";

import { NewPatientScreen } from "@/features/healthcare/components/patient-form-screen";

export const metadata: Metadata = { title: "Add patient" };

export default function NewPatientPage() {
  return <NewPatientScreen />;
}
