"use client";

import { Info } from "lucide-react";
import { useRouter } from "next/navigation";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ENVIRONMENTS } from "../catalogue";
import { useOnboarding } from "../onboarding-provider";
import { StepShell } from "./step-shell";

export function ModulesStep() {
  const { draft, update } = useOnboarding();
  const router = useRouter();
  const env = ENVIRONMENTS[draft.industry];
  const off = env.modules.filter((m) => !draft.modules.includes(m.code)).map((m) => m.label);
  const required = env.modules.find((m) => m.code === env.required)!;

  function toggle(code: string, on: boolean) {
    if (code === env.required) return;
    update({ modules: env.modules.map((m) => m.code).filter((c) => (c === code ? on : draft.modules.includes(c))) });
  }

  return (
    <StepShell
      step={5}
      title={`Choose your ${env.short.toLowerCase()} modules`}
      description="Start with what you need today. Shared capabilities (QR, staff, documents, audit) are always included."
      back="/onboarding/branches"
      note={`${draft.modules.length} of ${env.modules.length} modules selected`}
      action="Continue"
      onContinue={() => router.push("/onboarding/team")}
    >
      <div className="grid max-w-[548px] gap-3 sm:grid-cols-2">
        {env.modules.map(({ code, label, icon: Icon }) => {
          const on = draft.modules.includes(code);
          return (
            <label
              key={code}
              className={cn(
                "flex h-[50px] items-center gap-2.5 rounded-[18px] border px-3.5 text-[14px] font-medium transition-colors",
                on ? "border-primary/80" : "border-transparent shadow-soft",
                code !== env.required && "cursor-pointer",
              )}
            >
              <Icon className={cn("size-[18px] shrink-0", on ? "text-primary" : "text-muted-foreground")} aria-hidden />
              <span className="flex-1 truncate">{label}</span>
              <Switch checked={on} onCheckedChange={(v) => toggle(code, v)} aria-disabled={code === env.required || undefined} aria-describedby={code === env.required ? "required-module" : undefined} />
            </label>
          );
        })}
      </div>
      <div id="required-module" className="mt-4 flex gap-3 rounded-xl bg-[#f0f9ff] p-4">
        <Info className="size-[18px] shrink-0 text-[#0369a1]" aria-hidden />
        <div className="-mt-px text-[13.5px] leading-[18px]">
          <p className="font-medium">{required.label} is required</p>
          <p className="mt-0.5 text-secondary-foreground">
            {env.requiredReason}{" "}
            {off.length > 0
              ? `${new Intl.ListFormat("en-GB").format(off)} can be activated later from Administration → Modules.`
              : "You can change the others later from Administration → Modules."}
          </p>
        </div>
      </div>
    </StepShell>
  );
}
