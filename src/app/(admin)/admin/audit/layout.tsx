import { SystemPermissionBoundary } from "@/components/access/system-permission-boundary";

export default function AdminAuditLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SystemPermissionBoundary permission="system:logs">
      {children}
    </SystemPermissionBoundary>
  );
}
