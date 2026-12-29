"use client";

import { ChevronDown, X } from "lucide-react";
import { useState } from "react";

import { Spinner } from "@/components/feedback/spinner";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { describeError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { useRecordList } from "../api";
import type { FieldControl } from "../types";

interface PickerProps<T> extends Omit<FieldControl, "onChange"> {
  onChange: (id: string, row: T | null) => void;
  endpoint: string;
  /** Name of a row, in the list and once chosen. */
  name: (row: T) => string;
  /** Small text at the end of a row, e.g. its price. */
  hint?: (row: T) => React.ReactNode;
  /** Leaves out rows that can't be chosen here. */
  accept?: (row: T) => boolean;
  placeholder: string;
  /** Read out for the trigger when no label points at it. */
  label?: string;
  clearable?: boolean;
}

/** Chooses one record from a long list, searched on the server. */
export function RecordPicker<T extends { id: string }>({ id, value, onChange, invalid, describedBy, endpoint, name, hint, accept, placeholder, label, clearable }: PickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<T | null>(null);
  const shown = value && chosen?.id === value ? chosen : null;

  function choose(row: T | null) {
    setChosen(row);
    setOpen(false);
    setSearch("");
    onChange(row?.id ?? "", row);
  }

  return (
    <div className="relative">
      {/* modal: keeps the list scrollable when the picker sits inside a dialog. */}
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-label={label && (shown ? `${label}: ${name(shown)}` : label)}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className="flex h-8 w-full items-center justify-between gap-2 rounded-lg border border-input px-2.5 text-left text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
          >
            <span className={cn("truncate", !shown && "text-muted-foreground", clearable && shown && "pr-5")}>{shown ? name(shown) : placeholder}</span>
            {!(clearable && shown) && <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
          </button>
        </PopoverTrigger>
        <PopoverContent id={`${id}-list`} align="start" className="w-(--radix-popover-trigger-width) min-w-72 p-0">
          <Command shouldFilter={false}>
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search" />
            <Results endpoint={endpoint} search={search} name={name} hint={hint} accept={accept} onChoose={choose} />
          </Command>
        </PopoverContent>
      </Popover>
      {clearable && shown && (
        <button type="button" onClick={() => choose(null)} aria-label="Clear" className="absolute top-1/2 right-2 -translate-y-1/2 rounded text-muted-foreground hover:text-foreground">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Mounted only while the picker is open, so a form doesn't load lists nobody opens. */
function Results<T extends { id: string }>({ endpoint, search, name, hint, accept, onChoose }: Pick<PickerProps<T>, "endpoint" | "name" | "hint" | "accept"> & { search: string; onChoose: (row: T) => void }) {
  const term = useDebouncedValue(search.trim(), 250);
  const list = useRecordList<T>(endpoint, { search: term || undefined, page: 1, page_size: 50 });
  const rows = (list.data?.results ?? []).filter((row) => !accept || accept(row));
  return (
    <CommandList>
      {rows.length ? (
        <CommandGroup>
          {rows.map((row) => (
            <CommandItem key={row.id} value={row.id} onSelect={() => onChoose(row)} className="[&>svg:last-child]:hidden">
              <span className="min-w-0 flex-1 truncate">{name(row)}</span>
              {hint && <span className="shrink-0 text-meta text-muted-foreground tabular-nums">{hint(row)}</span>}
            </CommandItem>
          ))}
        </CommandGroup>
      ) : (
        <p className="flex justify-center px-3 py-6 text-center text-body text-muted-foreground" role="status">
          {list.isPending ? <Spinner size={18} /> : list.isError ? describeError(list.error) : term ? `Nothing matches “${term}”.` : "Nothing here yet."}
        </p>
      )}
    </CommandList>
  );
}
