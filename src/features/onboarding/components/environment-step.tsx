"use client";

import { CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";
import type { Industry } from "@/types/api";
import { defaultModules, ENVIRONMENTS, FUTURE_ENVIRONMENTS } from "../catalogue";
import { useOnboarding } from "../onboarding-provider";
import { StepShell } from "./step-shell";
import { Tag } from "./tag";

export function EnvironmentStep() {
  const { draft, update } = useOnboarding();
  const router = useRouter();

  function select(industry: Industry) {
    if (industry === draft.industry) return;
    // Modules and roles belong to the industry, so choices made for the other one don't carry over.
    update({ industry, modules: defaultModules(industry), invitations: draft.invitations.map((i) => ({ ...i, role_key: "" })) });
  }

  return (
    <StepShell
      step={3}
      title="Choose your operating environment"
      description="You can activate more industry experiences later without a new account."
      back="/onboarding/organisation"
      action={`Continue with ${ENVIRONMENTS[draft.industry].short}`}
      onContinue={() => router.push("/onboarding/branches")}
    >
      <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Operating environment">
        {(Object.keys(ENVIRONMENTS) as Industry[]).map((key) => {
          const env = ENVIRONMENTS[key];
          const Icon = env.icon;
          const selected = draft.industry === key;
          return (
            <label
              key={key}
              className={cn(
                "flex min-h-[156px] cursor-pointer flex-col rounded-[20px] border-2 p-5 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
                selected ? "border-primary bg-primary-subtle" : "border-transparent bg-background shadow-soft hover:bg-muted/50",
              )}
            >
              <input type="radio" name="environment" value={key} checked={selected} onChange={() => select(key)} className="sr-only" />
              <span className="flex items-center gap-3">
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", selected ? "bg-primary text-white" : "bg-muted")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="flex-1">
                  <span className="block font-display text-[15px] leading-[22px] font-semibold">{env.label}</span>
                  <Tag tone={selected ? "info" : "success"} className="mt-1">
                    {env.badge}
                  </Tag>
                </span>
                {selected && <CircleCheck className="size-[22px] shrink-0 text-primary" aria-hidden />}
              </span>
              <span className="mt-3 text-[13px] leading-[18px] text-secondary-foreground">{env.description}</span>
            </label>
          );
        })}
        {FUTURE_ENVIRONMENTS.map(({ label, icon: Icon }) => (
          <div key={label} className="rounded-[20px] p-5 opacity-60 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <p className="font-display text-[15px] leading-[22px] font-semibold">{label}</p>
                <Tag className="mt-1">Future</Tag>
              </div>
            </div>
            <p className="mt-2.5 text-[13px] leading-[18px] text-secondary-foreground">Planned industry experience.</p>
          </div>
        ))}
      </div>
    </StepShell>
  );
}
