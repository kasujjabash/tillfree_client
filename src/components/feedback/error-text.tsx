import { CircleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

/** What is wrong with one field, under it. */
export function ErrorText({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div role="alert" className={cn("flex animate-in items-start gap-1.5 text-[12.5px] leading-[17px] font-medium text-destructive duration-200 fade-in-0 slide-in-from-top-1", className)} {...props}>
      <CircleAlert className="mt-px size-[15px] shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
