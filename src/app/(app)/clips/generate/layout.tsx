import { WorkspacePermissionBoundary } from "@/components/access/workspace-permission-boundary";

export default function GenerateClipsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspacePermissionBoundary permission="generation:start">
      {children}
    </WorkspacePermissionBoundary>
  );
}
