"use client";

import { EllipsisIcon, EyeOff, Lock } from "lucide-react";
import Link from "next/link";
import { createContext, use } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { PatientName } from "../../types";

/** Patient names can be hidden while the dashboard is on a shared screen. */
export const PrivacyContext = createContext<{ hidden: boolean; toggle: () => void }>({ hidden: false, toggle: () => {} });

/** The name to show, or why there is none. */
export function usePatientLabel() {
  const { hidden } = use(PrivacyContext);
  return (patient: PatientName) => (!patient ? "Restricted" : hidden ? "Patient" : patient.display_name);
}

export function PatientLabel({ patient }: { patient: PatientName }) {
  const { hidden } = use(PrivacyContext);
  const label = usePatientLabel()(patient);
  if (patient && !hidden) return <>{label}</>;
  const Icon = patient ? EyeOff : Lock;
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}

/** The "…" menu of a card. `privacy` adds the switch that hides patient names. */
export function CardMenu({
  label,
  links,
  privacy,
  className,
}: {
  label: string;
  links: { label: string; href: string }[];
  privacy?: boolean;
  className?: string;
}) {
  const { hidden, toggle } = use(PrivacyContext);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className={cn("-mr-1.5 text-secondary-foreground", className)} aria-label={`${label}: more options`}>
          <EllipsisIcon aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {links.map((l) => (
          <DropdownMenuItem key={l.label} asChild>
            <Link href={l.href}>{l.label}</Link>
          </DropdownMenuItem>
        ))}
        {privacy && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={toggle}>{hidden ? "Show patient names" : "Hide patient names"}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Diagonal stripes, used for progress and chart bars. */
export const stripes = (color: string, base: string) => ({
  backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 4px, ${base} 4px 6.5px)`,
});

/** "↑ 4.2%". The arrow is read out as a word. */
export function ChangeText({ value, unit = "%" }: { value: number; unit?: string }) {
  return (
    <>
      <span aria-hidden>{value >= 0 ? "↑" : "↓"} </span>
      <span className="sr-only">{value >= 0 ? "Up " : "Down "}</span>
      {Math.abs(value)}
      {unit === "%" ? "%" : ` ${unit}`}
    </>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="flex flex-1 items-center justify-center py-8 text-center text-[13px] text-muted-foreground">{children}</p>;
}
