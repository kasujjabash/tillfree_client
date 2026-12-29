import type { Metadata } from "next";

import { ImagingScreen } from "@/features/healthcare/components/imaging-screen";

export const metadata: Metadata = { title: "Imaging" };

export default function ImagingPage() {
  return <ImagingScreen />;
}
