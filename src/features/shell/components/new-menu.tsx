"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ALL_NAV_ITEMS, canSee } from "@/config/navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";

/** Quick-create actions, each tied to the destination that owns it. */
const ACTIONS: { label: string; target: string; path?: string; permission?: string }[] = [
  { label: "New sale", target: "sales" },
  { label: "New invoice", target: "invoicing" },
  { label: "Add product", target: "products" },
  { label: "Record expense", target: "expenses" },
  { label: "Raise purchase order", target: "procurement" },
  { label: "Register patient", target: "patients", path: "healthcare/patients/new", permission: "healthcare.patient.create" },
  { label: "Book appointment", target: "appointments" },
  { label: "Admit patient", target: "inpatients" },
  { label: "Invite person", target: "people" },
];

/** The "New" button in the top bar: only actions this member can reach are listed. */
export function NewMenu() {
  const { href, permissions, modules, organisation } = useWorkspace();
  const items = ACTIONS.flatMap((a) => {
    const nav = ALL_NAV_ITEMS.find((n) => n.id === a.target);
    if (!nav || !canSee(nav, { permissions, modules }) || (a.permission && !permissions.has(a.permission))) return [];
    const industry = nav.section === "business" || nav.section === "healthcare" ? nav.section : null;
    if (industry && !organisation.industries.includes(industry)) return [];
    return [{ ...a, icon: nav.icon, path: a.path ?? nav.path }];
  });
  if (items.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-10 gap-2 px-3 sm:px-[18px]">
          <Plus aria-hidden />
          <span className="max-sm:sr-only">New</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Create</DropdownMenuLabel>
        {items.map((i) => {
          const Icon = i.icon;
          return (
            <DropdownMenuItem key={i.target} asChild>
              <Link href={href(i.path)}>
                <Icon aria-hidden />
                {i.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
