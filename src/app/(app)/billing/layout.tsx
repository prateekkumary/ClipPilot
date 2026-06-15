import { WorkspacePermissionBoundary } from "@/components/access/workspace-permission-boundary";

export default function BillingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspacePermissionBoundary permission="billing:read">
      {children}
    </WorkspacePermissionBoundary>
  );
}
