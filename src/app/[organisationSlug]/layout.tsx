import { AppShell } from "@/features/shell/components/app-shell";
import { RequireAuth } from "@/features/authentication/require-auth";
import { WorkspaceRouteGuard } from "@/features/workspace/components/route-guard";
import { WorkspaceProvider } from "@/features/workspace/workspace-provider";

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/[organisationSlug]">) {
  const { organisationSlug } = await params;
  return (
    <RequireAuth>
      <WorkspaceProvider slug={organisationSlug}>
        <AppShell>
          <WorkspaceRouteGuard>{children}</WorkspaceRouteGuard>
        </AppShell>
      </WorkspaceProvider>
    </RequireAuth>
  );
}
