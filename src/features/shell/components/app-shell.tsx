"use client";

import { useState, useSyncExternalStore } from "react";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { TopBar } from "./top-bar";

const wideQuery = "(min-width: 1024px)";

function useIsWide() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(wideQuery);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(wideQuery).matches,
    () => true,
  );
}

/**
 * Floating navy sidebar over a light canvas. Only the content area scrolls, so
 * navigation stays in view on long pages. Tablets start with the icon rail.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const wide = useIsWide();
  const [choice, setChoice] = useState<{ wide: boolean; open: boolean } | null>(null);
  const open = choice?.wide === wide ? choice.open : wide;

  return (
    <SidebarProvider
      open={open}
      onOpenChange={(next) => setChoice({ wide, open: next })}
      className="h-svh bg-background"
      style={{ "--sidebar-width": "17.5rem", "--sidebar-width-icon": "4rem" } as React.CSSProperties}
    >
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-label shadow-[var(--shadow-overlay)] focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0 overflow-hidden bg-background md:pt-4 md:pl-4">
        <TopBar />
        <div id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
