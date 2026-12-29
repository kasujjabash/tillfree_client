"use client";

import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { DetailConfig, RecordContext } from "../types";

/** Read-only detail panel for one record, opened from a table row. */
export function RecordDetailSheet<T>({
  row,
  config,
  ctx,
  onClose,
}: {
  row: T | null;
  config: DetailConfig<T>;
  ctx: RecordContext;
  onClose: () => void;
}) {
  return (
    <Sheet open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-[480px]">
        {row !== null && (
          <>
            <SheetHeader className="border-b px-6 pt-5 pb-4">
              <SheetTitle className="pr-8 text-[17px] leading-7 font-semibold">{config.title(row)}</SheetTitle>
              {config.subtitle ? (
                <SheetDescription>{config.subtitle(row, ctx)}</SheetDescription>
              ) : (
                <SheetDescription className="sr-only">Details</SheetDescription>
              )}
              {config.status && <div className="mt-2 flex flex-wrap items-center gap-1.5">{config.status(row, ctx)}</div>}
            </SheetHeader>
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {config.sections(row, ctx).map((section) => (
                <section key={section.title} aria-label={section.title}>
                  <h3 className="mb-2.5 text-overline text-muted-foreground">{section.title}</h3>
                  {typeof section.items === "function" ? (
                    section.items(row, ctx)
                  ) : (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {section.items.map((item) => (
                        <div key={item.label} className={cn("min-w-0", item.wide && "col-span-2")}>
                          <dt className="text-meta text-muted-foreground">{item.label}</dt>
                          <dd className="mt-0.5 text-body break-words">{item.value ?? "—"}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
              ))}
            </div>
            {config.actions && (
              <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">{config.actions(row, { ...ctx, close: onClose })}</SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
