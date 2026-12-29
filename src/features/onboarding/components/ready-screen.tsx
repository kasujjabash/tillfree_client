"use client";

import { ChevronRight, CircleCheckBig } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { pill } from "@/components/forms/soft-fields";
import { brandTheme } from "@/components/layout/brand-theme";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { ENVIRONMENTS, NEXT_STEPS } from "../catalogue";
import { useOnboarding } from "../onboarding-provider";

export function ReadyScreen() {
  const { completed } = useOnboarding();
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    if (!completed) router.replace("/select-organisation");
  }, [completed, router]);
  if (!completed) return <FullPageLoader label="Opening your workspace" />;

  const { organisation, industry, branches, modules, invitations } = completed;
  const summary = [
    organisation.name,
    ENVIRONMENTS[industry].label,
    `${branches} ${branches === 1 ? "branch" : "branches"}`,
    `${modules.length} ${modules.length === 1 ? "module" : "modules"}`,
    invitations > 0 && `${invitations} ${invitations === 1 ? "invitation" : "invitations"} sent`,
  ].filter(Boolean);

  return (
    <main className={cn(brandTheme, "flex min-h-svh flex-col items-center justify-center bg-muted px-4 py-10")}>
      <span className="flex size-[72px] items-center justify-center rounded-full bg-success-subtle text-success">
        <CircleCheckBig className="size-10" aria-hidden />
      </span>
      <h1 className="mt-5 text-center font-display text-[28px] leading-[40px] font-semibold sm:text-[32px]">Your workspace is ready</h1>
      <p className="mt-4 text-center text-[15px] leading-[22px] text-secondary-foreground">{summary.join(" · ")}</p>
      <section aria-labelledby="next-steps" className="mt-4 w-full max-w-[560px] rounded-[20px] bg-background p-5 shadow-soft">
        <h2 id="next-steps" className="font-display text-[15px] leading-[22px] font-semibold">
          Suggested next steps
        </h2>
        <ul className="mt-2.5">
          {NEXT_STEPS[industry].filter((s) => !s.module || modules.includes(s.module)).map(({ label, path }) => {
            const checked = done.includes(label);
            return (
              <li key={label} className="flex h-[30px] items-center gap-2.5">
                <Checkbox
                  checked={checked}
                  onCheckedChange={(c) => setDone((d) => (c === true ? [...d, label] : d.filter((x) => x !== label)))}
                  aria-label={`Mark "${label}" as done`}
                />
                <Link href={`/${organisation.slug}/${path}`} className={cn("flex flex-1 items-center justify-between rounded-md pr-1 text-[14px] hover:text-primary", checked && "text-muted-foreground")}>
                  {label}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <Link href={`/${organisation.slug}/overview`} className={cn(pill(), "mt-5")}>
        <ChevronRight className="size-4" aria-hidden />
        Go to dashboard
      </Link>
    </main>
  );
}
