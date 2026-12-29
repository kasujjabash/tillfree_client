import { useSyncExternalStore } from "react";

/**
 * The one-time token of an emailed link. The server puts it after the "#"
 * (…/reset-password#token=…), which browsers never send to any server.
 * "?token=" works too. null while the page is loading, "" when there is none.
 */
export function useLinkToken(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function read() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? new URLSearchParams(window.location.search).get("token") ?? "";
}
