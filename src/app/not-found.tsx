import { Compass } from "lucide-react";
import Link from "next/link";

import { EmptyState, StateAction } from "@/components/feedback/states";

export default function NotFound() {
  return (
    <EmptyState
      size="page"
      icon={Compass}
      title="Page not found"
      description="The address may be mistyped, or the page may have moved."
      action={
        <StateAction asChild>
          <Link href="/">Go to Tillfree</Link>
        </StateAction>
      }
    />
  );
}
