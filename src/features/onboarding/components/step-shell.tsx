"use client";

import { ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { Spinner } from "@/components/feedback/spinner";
import { pill } from "@/components/forms/soft-fields";
import { SplitLayout } from "@/components/layout/split-layout";
import { useOnboarding } from "../onboarding-provider";

/** One setup step: heading, content, and the Back / Continue bar at the bottom. */
export function StepShell({
  step,
  title,
  description,
  back,
  note,
  action,
  onContinue,
  busy = false,
  children,
}: {
  step: 2 | 3 | 4 | 5 | 6;
  title: string;
  description: string;
  back: string;
  note?: string;
  action: string;
  onContinue: () => void;
  busy?: boolean;
  children: React.ReactNode;
}) {
  const { draft, completed } = useOnboarding();
  const router = useRouter();

  // Later steps build on the organisation's details; opened directly, they start there.
  const missing = step > 2 && !draft.organisation.name && !completed;
  useEffect(() => {
    if (missing) router.replace("/onboarding/organisation");
  }, [missing, router]);
  if (missing) return <FullPageLoader label="Opening setup" />;

  return (
    <SplitLayout stage={step === 6 ? "team" : "workspace"}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onContinue();
        }}
        className="flex w-full max-w-[716px] flex-1 flex-col px-1 pt-8 pb-2 sm:px-6 lg:pt-14 lg:pb-6 lg:pl-10 xl:pl-[72px]"
      >
        <p className="text-[12.5px] font-semibold tracking-[0.01em] text-primary uppercase">Step {step} of 8</p>
        <h1 className="mt-2 font-display text-[22px] leading-[30px] font-semibold sm:text-[24px]">{title}</h1>
        <p className="mt-1.5 text-[15px] leading-[20px] text-secondary-foreground">{description}</p>
        <div className="mt-6 flex-1">{children}</div>
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link href={back} className={pill("outline")}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            {note && (
              <span className="text-[13px] text-muted-foreground" aria-live="polite">
                {note}
              </span>
            )}
            <button type="submit" disabled={busy} className={pill()}>
              {busy ? <Spinner size={16} className="text-current" /> : <ChevronRight className="size-4" aria-hidden />}
              {action}
            </button>
          </div>
        </div>
      </form>
    </SplitLayout>
  );
}
