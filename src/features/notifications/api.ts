import { useQuery } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { CursorPage } from "@/types/api";
import type { AppNotification } from "./types";

export function useNotifications() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).notifications.all,
    queryFn: ({ signal }) =>
      apiRequest<CursorPage<AppNotification>>("/notifications/", { organisationId: organisation.id, signal }),
    refetchInterval: 60_000,
  });
}
