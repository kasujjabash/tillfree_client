import { Check } from "lucide-react";
import Link from "next/link";

import { Logo, LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { brandTheme } from "./brand-theme";

type Stage = "sign-in" | "account" | "workspace" | "team";

const STAGES: Record<Stage, { step: 1 | 2 | 3; badge: string; title: string; description: string }> = {
  "sign-in": {
    step: 1,
    badge: "Room to grow",
    title: "One platform. Every operation.",
    description: "Patients, appointments, home care, labs, deliveries, billing and your teams — in one secure workspace.",
  },
  account: {
    step: 1,
    badge: "Welcome to Tillfree",
    title: "Start your journey",
    description: "Set up your organisation in three simple steps. It takes about 10 minutes.",
  },
  workspace: {
    step: 2,
    badge: "Step 2 · Workspace",
    title: "Shape your workspace",
    description: "Tell us how you operate, then pick only the modules you need.",
  },
  team: {
    step: 3,
    badge: "Almost there",
    title: "Bring your team in",
    description: "Invite your people and give each role the right access.",
  },
};

const STEPS = ["Create your account", "Set up your organisation", "Invite team & launch"];

/** Brand panel on the left, one task on the right. Below `lg` only the logo remains of the panel. */
export function SplitLayout({ stage, children }: { stage: Stage; children: React.ReactNode }) {
  return (
    <div className={cn(brandTheme, "flex min-h-svh flex-col bg-background p-4 lg:flex-row")}>
      <BrandPanel stage={stage} />
      <header className="px-1 pt-2 sm:px-6 lg:hidden">
        <Link href="/" aria-label="Tillfree home" className="inline-block rounded-md">
          <Logo className="h-8" />
        </Link>
      </header>
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}

function BrandPanel({ stage }: { stage: Stage }) {
  const { step, badge, title, description } = STAGES[stage];
  return (
    <aside className="brand-panel sticky top-4 hidden h-[calc(100svh-2rem)] min-h-[620px] w-[45.5%] max-w-[760px] shrink-0 flex-col justify-between rounded-[32px] p-8 text-white lg:flex xl:p-12">
      <Link href="/" aria-label="Tillfree home" className="w-fit rounded-md">
        <Logo variant="white" className="h-8" />
      </Link>
      <div>
        <p className="inline-flex h-9 items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 text-[14.5px] font-medium">
          {badge}
          <LogoMark className="h-[17px]" />
        </p>
        <p className="mt-4 max-w-[540px] font-display text-[42px] leading-[1.15] font-semibold tracking-[-0.01em] xl:text-[52px]">{title}</p>
        <p className="mt-4 max-w-[540px] text-[16px] leading-[26px] font-light text-white/90 xl:text-[17.5px]">{description}</p>
        <ol className="mt-10 grid max-w-[560px] grid-cols-3 gap-3 xl:mt-12">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const current = n === step;
            const done = n < step;
            return (
              <li
                key={label}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-[136px] flex-col justify-between rounded-[20px] border p-4 text-[14.5px] leading-[21px]",
                  current ? "border-white bg-white font-medium text-foreground" : "border-white/25 bg-white/15 text-white/85",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-[13px] font-semibold",
                    current && "bg-primary text-white",
                    done && "bg-(--brand-yellow) text-foreground",
                    !current && !done && "border border-white/70 text-white",
                  )}
                >
                  {done ? <Check className="size-4" aria-hidden /> : n}
                  {done && <span className="sr-only">Done</span>}
                </span>
                <span className="max-w-[118px]">{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}
