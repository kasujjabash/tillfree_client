"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { EmptyState, StateAction } from "./states";

/** Shown instead of patient information until two-step verification is on, with the way to turn it on. */
export function TwoStepNeeded({
  description = "Patient information opens after you turn on two-step verification and sign in again.",
  className,
  size,
}: {
  description?: string;
  className?: string;
  size?: "inline" | "page";
}) {
  const { organisationSlug } = useParams<{ organisationSlug?: string }>();
  return (
    <EmptyState
      icon={ShieldCheck}
      title="Two-step verification needed"
      description={description}
      className={className}
      size={size}
      action={
        organisationSlug && (
          <StateAction variant="default" asChild>
            <Link href={`/${organisationSlug}/account/security#two-step`}>
              <ShieldCheck aria-hidden />
              Set up two-step verification
            </Link>
          </StateAction>
        )
      }
    />
  );
}
