"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { SOFT_CONTROL } from "./soft-fields";
import { ageFrom, checkBirthDate, daysIn, OLDEST, toIso, todayIso } from "./birth-date";

const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat("en-GB", { month: "long" }).format(new Date(2024, i, 1)));
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

interface Parts {
  day: string;
  month: string;
  year: string;
}

const partsOf = (value: string): Parts => {
  const [year = "", month = "", day = ""] = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-") : [];
  return { year, month: month && String(Number(month)), day: day && String(Number(day)) };
};

const digits = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);

/**
 * Day, month and year are typed or picked from the calendar; the age is worked
 * out beside them. People who only know their age can give that instead. The
 * value is described in birth-date.ts; an unfinished date is passed on as it is,
 * so checkBirthDate can say what is missing.
 */
export function BirthDateField({ id, value, onChange, invalid, describedBy, soft }: { id: string; value: string; onChange: (value: string) => void; invalid: boolean; describedBy?: string; /** The filled look of soft-fields.tsx. */ soft?: boolean }) {
  const look = soft && cn(SOFT_CONTROL, "px-2");
  const [parts, setParts] = useState(() => partsOf(value));
  const [ageOnly, setAgeOnly] = useState(/^\d{4}$/.test(value));
  const [age, setAge] = useState(ageOnly ? String(new Date().getFullYear() - Number(value)) : "");
  const [open, setOpen] = useState(false);

  function change(next: Parts) {
    setParts(next);
    const { day, month, year } = next;
    onChange(day && month && year.length === 4 ? toIso(Number(year), Number(month), Number(day)) : day || month || year ? "unfinished" : "");
  }

  function changeAge(text: string) {
    setAge(text);
    onChange(text ? String(new Date().getFullYear() - Number(text)) : "");
  }

  function switchMode() {
    setAgeOnly(!ageOnly);
    setParts(partsOf(""));
    setAge("");
    onChange("");
  }

  const known = value && !checkBirthDate(value) && !ageOnly ? ageFrom(value) : null;

  return (
    <div>
      {ageOnly ? (
        <div className="flex items-center gap-2">
          <Input id={id} inputMode="numeric" placeholder="e.g. 34" className={cn(look, "w-28")} value={age} onChange={(e) => changeAge(digits(e.target.value, 3))} aria-invalid={invalid} aria-describedby={describedBy} />
          <span className="text-body text-muted-foreground">years old, about</span>
        </div>
      ) : (
        <div role="group" aria-label="Date of birth" className="flex items-center gap-2">
          <Input id={id} aria-label="Day" inputMode="numeric" placeholder="Day" className={cn(look, "w-16 shrink-0 text-center")} value={parts.day} onChange={(e) => change({ ...parts, day: digits(e.target.value, 2) })} aria-invalid={invalid} aria-describedby={describedBy} />
          <Select value={parts.month} onValueChange={(month) => change({ ...parts, month })}>
            <SelectTrigger aria-label="Month" className={cn("min-w-0 flex-1 sm:max-w-44", soft && cn(SOFT_CONTROL, "w-auto data-[size=default]:h-12 sm:max-w-none"))} aria-invalid={invalid}>
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((name, i) => (
                <SelectItem key={name} value={String(i + 1)}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input aria-label="Year" inputMode="numeric" placeholder="Year" className={cn(look, "w-20 shrink-0 text-center")} value={parts.year} onChange={(e) => change({ ...parts, year: digits(e.target.value, 4) })} aria-invalid={invalid} />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label="Pick from a calendar" className={cn("shrink-0 text-primary", soft && "size-12 rounded-lg")}>
                <CalendarDays aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[308px] gap-3 rounded-xl p-4">
              <Calendar
                value={value}
                onPick={(date) => {
                  change(partsOf(date));
                  setOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
        {known !== null && <span className="font-medium text-success">{known < 1 ? "Under 1 year old" : `${known} ${known === 1 ? "year" : "years"} old`}</span>}
        <button type="button" className="font-medium text-primary hover:underline" onClick={switchMode}>
          {ageOnly ? "Enter the date of birth instead" : "I only know the age"}
        </button>
      </div>
    </div>
  );
}

/** One month at a time, with the month and year chosen from lists: a birthday can be decades back. */
function Calendar({ value, onPick }: { value: string; onPick: (date: string) => void }) {
  const today = todayIso();
  const [thisYear, thisMonth] = today.split("-").map(Number);
  const [shown, setShown] = useState(() => {
    if (value && !checkBirthDate(value)) return { year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) };
    return { year: thisYear - 30, month: 1 };
  });
  const { year, month } = shown;
  const oldest = thisYear - OLDEST;

  // Never past this month: nobody is born in the future.
  const show = (y: number, m: number) => setShown({ year: y, month: y === thisYear ? Math.min(m, thisMonth) : m });
  const step = (by: number) => {
    const index = year * 12 + month - 1 + by;
    show(Math.floor(index / 12), (index % 12) + 1);
  };
  const blanks = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous month" disabled={year === oldest && month === 1} onClick={() => step(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <Select value={String(month)} onValueChange={(m) => show(year, Number(m))}>
          <SelectTrigger size="sm" aria-label="Month shown" className="min-w-0 flex-1 font-semibold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((name, i) => (
              <SelectItem key={name} value={String(i + 1)} disabled={year === thisYear && i + 1 > thisMonth}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(year)} onValueChange={(y) => show(Number(y), month)}>
          <SelectTrigger size="sm" aria-label="Year shown" className="w-[82px] font-semibold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {Array.from({ length: OLDEST + 1 }, (_, i) => String(thisYear - i)).map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Next month" disabled={year === thisYear && month === thisMonth} onClick={() => step(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden className="py-1 text-meta font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {Array.from({ length: daysIn(year, month) }, (_, i) => {
          const date = toIso(year, month, i + 1);
          return (
            <button
              key={date}
              type="button"
              aria-label={`${i + 1} ${MONTHS[month - 1]} ${year}`}
              aria-pressed={date === value}
              disabled={date > today}
              style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              onClick={() => onPick(date)}
              className={cn(
                "flex h-9 items-center justify-center rounded-lg text-body tabular-nums transition-colors outline-none hover:bg-primary-subtle hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-muted-foreground/40",
                date === today && "font-semibold text-primary",
                date === value && "bg-primary font-semibold text-primary-foreground hover:bg-primary hover:text-primary-foreground",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}
