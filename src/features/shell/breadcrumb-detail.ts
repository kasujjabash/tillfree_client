import { useEffect, useSyncExternalStore } from "react";

/** The page below a navigation item, e.g. "Add patient" under Patients. */
let shown: string | null = null;
const listeners = new Set<() => void>();

function show(label: string | null) {
  shown = label;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Names the current page in the top bar for as long as the caller is on screen. */
export function useBreadcrumbDetail(label: string | null) {
  useEffect(() => {
    show(label);
    return () => show(null);
  }, [label]);
}

export const useShownBreadcrumbDetail = () =>
  useSyncExternalStore(
    subscribe,
    () => shown,
    () => null,
  );
