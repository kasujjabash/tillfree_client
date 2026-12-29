"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Panel } from "@/components/data-display/panel";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { isApiError } from "@/lib/api/errors";
import { formatTime } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { useCareCalendar } from "../../api";
import type { CalendarItemKind } from "../../types";
import { usePatientLabel } from "./shared";

const DOT: Record<CalendarItemKind, string> = {
  appointment: "bg-primary-bright",
  lab_collection: "bg-brand-yellow",
  home_visit: "bg-success",
};
const PREVIEW = 3;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const addDays = (date: string, days: number) => iso(new Date(utc(date).getTime() + days * 864e5));
function addMonths(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m - 1 + by, 1))).slice(0, 7);
}

/** A month of bookings. Opens on today, with today's items showing; any other day can be picked. */
export function CareCalendar({ today }: { today: string }) {
  const { format, href, can } = useWorkspace();
  const patientLabel = usePatientLabel();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(today);
  const query = useCareCalendar(month);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) return;
    const onPointer = (e: PointerEvent) => {
      if (!grid.current?.contains(e.target as Node)) setSelected(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [selected]);

  const text = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(format.locale, { ...options, timeZone: "UTC" }).format(utc(date));
  const itemsOn = new Map(query.data?.days.map((d) => [d.date, d.items]));

  const first = `${month}-01`;
  const start = addDays(first, -utc(first).getUTCDay());
  const lastDay = addDays(`${addMonths(month, 1)}-01`, -1);
  const weeks = Math.ceil((utc(first).getUTCDay() + Number(lastDay.slice(8))) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  const showMonth = (by: number) => {
    setMonth(addMonths(month, by));
    setSelected(null);
  };
  const selectedWeek = selected ? Math.floor(days.indexOf(selected) / 7) : -1;
  const items = (selected && itemsOn.get(selected)) || [];

  return (
    <Panel className="p-5" aria-labelledby="calendar-month">
      <header className="flex items-center gap-2">
        <Button variant="outline" className="size-[34px] border-border p-0" aria-label="Previous month" onClick={() => showMonth(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <h2 id="calendar-month" aria-live="polite" className="flex-1 text-center text-card-title">
          {text(first, { month: "long", year: "numeric" })}
        </h2>
        <Button variant="outline" className="size-[34px] border-border p-0" aria-label="Next month" onClick={() => showMonth(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </header>

      <div aria-hidden className="mt-3 grid grid-cols-7 py-1.5 text-center text-meta font-medium text-secondary-foreground uppercase">
        {days.slice(0, 7).map((d) => (
          <span key={d}>{text(d, { weekday: "short" })}</span>
        ))}
      </div>

      <div ref={grid} className="relative grid flex-1 grid-cols-7 gap-y-1.5 pt-1.5">
        {days.map((date) => {
          const outside = !date.startsWith(month);
          const dayItems = outside ? [] : (itemsOn.get(date) ?? []);
          const isToday = date === today;
          return (
            <div key={date} className="flex h-[49px] flex-col items-center">
              <button
                type="button"
                disabled={outside}
                aria-label={`${text(date, { weekday: "long", day: "numeric", month: "long" })}${dayItems.length ? `, ${dayItems.length} booked` : ""}`}
                aria-current={isToday ? "date" : undefined}
                aria-expanded={outside ? undefined : selected === date}
                onClick={() => setSelected(selected === date ? null : date)}
                className={cn(
                  "flex size-[34px] items-center justify-center rounded-[10px] text-label tabular-nums",
                  outside ? "text-subtle-foreground" : "hover:bg-accent",
                  selected === date && !isToday && "bg-primary-subtle text-primary",
                  isToday && !outside && "bg-primary text-white hover:bg-primary",
                )}
              >
                {Number(date.slice(8))}
              </button>
              <span aria-hidden className="mt-1 flex gap-[3px]">
                {[...new Set(dayItems.map((i) => i.kind))].map((kind) => (
                  <span key={kind} className={cn("size-[5px] rounded-full", DOT[kind])} />
                ))}
              </span>
            </div>
          );
        })}

        {selected && selectedWeek >= 0 && (
          <div
            role="dialog"
            aria-label={text(selected, { weekday: "long", day: "numeric", month: "long" })}
            className="absolute -right-1 z-20 w-[min(278px,calc(100%+8px))] rounded-[14px] bg-inverse px-3.5 py-3 text-white shadow-[var(--shadow-popover)]"
            // Below the week when there is room, above it near the end of the month.
            style={selectedWeek < 3 ? { top: selectedWeek * 55 + 6 + 34 + 8 } : { bottom: (weeks - selectedWeek) * 55 - 6 + 4 }}
          >
            <p className="text-label">
              {selected === today && "Today · "}
              {text(selected, { weekday: "short", day: "numeric", month: "short" }).replace(",", "")}
            </p>
            {query.isPending || items.length === 0 ? (
              <p className="py-1.5 text-meta text-sidebar-foreground">
                {query.isPending ? "Loading…" : isApiError(query.error) && ["mfa_required", "email_code_required"].includes(query.error.code) ? "Bookings show after you verify it's you." : query.isError ? "The calendar couldn't be loaded." : "Nothing booked."}
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1.5">
                {items.slice(0, PREVIEW).map((i) => (
                  <li key={i.id} className="flex items-center gap-2 text-meta font-medium">
                    <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", DOT[i.kind])} />
                    <span className="min-w-0 flex-1 truncate text-subtle-foreground">
                      {i.label} · {patientLabel(i.patient)}
                    </span>
                    <time dateTime={i.starts_at}>{formatTime(i.starts_at, format)}</time>
                  </li>
                ))}
                {items.length > PREVIEW && <li className="text-meta text-subtle-foreground">and {items.length - PREVIEW} more</li>}
              </ul>
            )}
            {can("healthcare.appointment.create") && (
              <Link
                href={href("healthcare/appointments?new=1")}
                className="mt-1.5 flex h-[30px] items-center gap-2 rounded-[10px] bg-white/10 px-2.5 text-meta font-medium outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
              >
                <Plus className="size-3.5" aria-hidden />
                Add item
              </Link>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
