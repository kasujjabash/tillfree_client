"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface PaginationProps {
  /** 1-based. */
  page: number;
  pageSize: number;
  /** Total matching rows across all pages. */
  count: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  /** Noun for the summary, e.g. "people". */
  noun?: string;
}

/** Pages to show: first, last, and a window around the current page, with gaps marked. */
export function pageItems(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const window = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages);
  if (page <= 3) window.push(2, 3, 4);
  if (page >= pages - 2) window.push(pages - 3, pages - 2, pages - 1);
  const middle = [...new Set(window)].filter((p) => p > 1 && p < pages).sort((a, b) => a - b);
  // A gap must hide at least two pages; hiding one is just that page.
  const first = middle[0];
  const last = middle[middle.length - 1];
  const items: (number | "gap")[] = [1];
  if (first === 3) items.push(2);
  else if (first > 3) items.push("gap");
  items.push(...middle);
  if (last === pages - 2) items.push(pages - 1);
  else if (last < pages - 2) items.push("gap");
  items.push(pages);
  return items;
}

export function PaginationBar({
  page,
  pageSize,
  count,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  noun = "entries",
}: PaginationProps) {
  if (count === 0) return null;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, count);

  return (
    <nav className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3" aria-label="Pagination">
      <p className="text-meta text-muted-foreground" aria-live="polite">
        Showing <span className="font-medium text-foreground tabular-nums">{from}</span> to{" "}
        <span className="font-medium text-foreground tabular-nums">{to}</span> of{" "}
        <span className="font-medium text-foreground tabular-nums">{count}</span> {noun}
      </p>

      <div className="flex items-center gap-4">
        {onPageSizeChange && (
          <label className="hidden items-center gap-2 text-meta text-muted-foreground sm:flex">
            Rows per page
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger size="sm" className="h-8 w-[72px] bg-surface" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {pageSizeOptions.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}

        {pages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="bg-surface"
              onClick={() => onPageChange(current - 1)}
              disabled={current <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft aria-hidden />
            </Button>
            <ul className="hidden items-center gap-1 sm:flex">
              {pageItems(current, pages).map((p, i) =>
                p === "gap" ? (
                  <li key={`gap-${i}`} aria-hidden className="w-6 text-center text-meta text-muted-foreground">
                    …
                  </li>
                ) : (
                  <li key={p}>
                    <Button
                      variant={p === current ? "default" : "ghost"}
                      size="icon"
                      className={cn("min-w-8 px-1.5 tabular-nums", p !== current && "text-muted-foreground")}
                      onClick={() => onPageChange(p)}
                      aria-label={`Page ${p}`}
                      aria-current={p === current ? "page" : undefined}
                    >
                      {p}
                    </Button>
                  </li>
                ),
              )}
            </ul>
            <span className="px-2 text-meta text-muted-foreground tabular-nums sm:hidden">
              {current} / {pages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="bg-surface"
              onClick={() => onPageChange(current + 1)}
              disabled={current >= pages}
              aria-label="Next page"
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
}
