"use client";

import { BookOpen, CircleHelp, Keyboard, LifeBuoy } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { docsUrl, supportUrl } from "@/config/env";

/** Links appear only when configured; no placeholder destinations. */
export function HelpMenu({ children, side, align = "end" }: { children?: React.ReactNode; side?: "top" | "right"; align?: "start" | "end" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {children ?? (
          <Button variant="ghost" className="size-10 bg-surface p-0 text-secondary-foreground shadow-card" aria-label="Help and support">
            <CircleHelp className="size-[18px]" aria-hidden />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={align} className="w-60">
        <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Help</DropdownMenuLabel>
        {docsUrl && (
          <DropdownMenuItem asChild>
            <a href={docsUrl} target="_blank" rel="noreferrer">
              <BookOpen aria-hidden />
              Documentation
            </a>
          </DropdownMenuItem>
        )}
        {supportUrl && (
          <DropdownMenuItem asChild>
            <a href={supportUrl} target="_blank" rel="noreferrer">
              <LifeBuoy aria-hidden />
              Contact support
            </a>
          </DropdownMenuItem>
        )}
        {(docsUrl || supportUrl) && <DropdownMenuSeparator />}
        <DropdownMenuLabel className="flex items-center gap-2 text-meta font-normal text-muted-foreground">
          <Keyboard className="size-3.5" aria-hidden />
          Keyboard shortcuts
        </DropdownMenuLabel>
        <DropdownMenuItem disabled className="opacity-100! data-disabled:opacity-100">
          Search
          <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem disabled className="opacity-100! data-disabled:opacity-100">
          Toggle sidebar
          <DropdownMenuShortcut>⌘B</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
