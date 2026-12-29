"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";

import { useCurrentUser } from "@/features/authentication/auth-provider";
import { defaultModules } from "./catalogue";
import type { CompletedSetup, OnboardingDraft } from "./types";

interface OnboardingState {
  draft: OnboardingDraft;
  completed: CompletedSetup | null;
}

interface OnboardingContextValue extends OnboardingState {
  update: (patch: Partial<OnboardingDraft>) => void;
  complete: (result: CompletedSetup) => void;
  /** The step this person was last on, or the first one. */
  lastStep: () => string;
}

const STEPS = ["organisation", "environment", "branches", "modules", "team"].map((step) => `/onboarding/${step}`);

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

const emptyDraft = (): OnboardingDraft => ({
  organisation: { name: "", organisation_type: "", size: "", country_code: "", contact_email: "", contact_phone: "" },
  industry: "healthcare",
  multiple_branches: false,
  branches: [{ id: "main", name: "Main branch", address: "", is_main: true, departments: ["Administration"] }],
  modules: defaultModules("healthcare"),
  invitations: [],
});

/**
 * Holds the setup answers across steps. The draft and the current step are kept
 * in localStorage per user, because the link that confirms an email opens in a
 * new tab and setup has to carry on there. Creating the workspace clears them.
 */
export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const storageKey = `tillfree.onboarding.v2.${user.id}`;
  const stepKey = `${storageKey}.step`;
  const pathname = usePathname();
  const router = useRouter();

  // Rendered only below RequireAuth, so this always runs in the browser.
  const [state, setState] = useState<OnboardingState>(() => {
    const fresh = { draft: emptyDraft(), completed: null };
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? { ...fresh, ...(JSON.parse(saved) as OnboardingState) } : fresh;
    } catch {
      return fresh;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* storage unavailable: the draft lasts for this page only */
    }
  }, [state, storageKey]);

  useEffect(() => {
    if (!STEPS.includes(pathname)) return;
    try {
      localStorage.setItem(stepKey, pathname);
    } catch {
      /* storage unavailable: setup resumes at the first step */
    }
  }, [pathname, stepKey]);

  // Setup open in two tabs: follow the other one, so an old tab never overwrites newer answers.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        const next = JSON.parse(event.newValue) as OnboardingState;
        setState(next);
        if (next.completed) router.replace("/onboarding/ready");
      } catch {
        /* unreadable: keep this tab's answers */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey, router]);

  const update = useCallback((patch: Partial<OnboardingDraft>) => setState((s) => ({ completed: null, draft: { ...s.draft, ...patch } })), []);
  const complete = useCallback(
    (completed: CompletedSetup) => {
      setState({ completed, draft: emptyDraft() });
      try {
        localStorage.removeItem(stepKey);
      } catch {
        /* storage unavailable: nothing was saved */
      }
    },
    [stepKey],
  );
  const lastStep = useCallback(() => {
    try {
      const saved = localStorage.getItem(stepKey);
      return saved && STEPS.includes(saved) ? saved : STEPS[0];
    } catch {
      return STEPS[0];
    }
  }, [stepKey]);

  const value = useMemo(() => ({ ...state, update, complete, lastStep }), [state, update, complete, lastStep]);
  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding() {
  const ctx = use(OnboardingContext);
  if (!ctx) throw new Error("useOnboarding must be used inside <OnboardingProvider>");
  return ctx;
}
