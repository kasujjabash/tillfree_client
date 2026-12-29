"use client";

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
}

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
 * Holds the setup answers across steps. The draft is kept in sessionStorage per
 * user, so a reload keeps it and closing the tab discards it.
 */
export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const storageKey = `tillfree.onboarding.v2.${user.id}`;

  // Rendered only below RequireAuth, so this always runs in the browser.
  const [state, setState] = useState<OnboardingState>(() => {
    const fresh = { draft: emptyDraft(), completed: null };
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? { ...fresh, ...(JSON.parse(saved) as OnboardingState) } : fresh;
    } catch {
      return fresh;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* storage unavailable: the draft lasts for this page only */
    }
  }, [state, storageKey]);

  const update = useCallback((patch: Partial<OnboardingDraft>) => setState((s) => ({ completed: null, draft: { ...s.draft, ...patch } })), []);
  const complete = useCallback(
    (completed: CompletedSetup) => setState({ completed, draft: emptyDraft() }),
    [],
  );

  const value = useMemo(() => ({ ...state, update, complete }), [state, update, complete]);
  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding() {
  const ctx = use(OnboardingContext);
  if (!ctx) throw new Error("useOnboarding must be used inside <OnboardingProvider>");
  return ctx;
}
