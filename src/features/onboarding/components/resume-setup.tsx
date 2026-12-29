"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { useOnboarding } from "../onboarding-provider";

/** Opens setup at the step the person was last on. */
export function ResumeSetup() {
  const { lastStep } = useOnboarding();
  const router = useRouter();
  useEffect(() => router.replace(lastStep()), [router, lastStep]);
  return <FullPageLoader label="Opening setup" />;
}
