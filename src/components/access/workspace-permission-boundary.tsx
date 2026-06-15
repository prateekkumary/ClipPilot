import { redirect } from "next/navigation";
import type { WorkspacePermission } from "@/lib/abac";
import {
  ApiError,
  requireApiContext,
  requireWorkspacePermission,
} from "@/lib/api";

export async function WorkspacePermissionBoundary({
  permission,
  children,
}: {
  permission: WorkspacePermission;
  children: React.ReactNode;
}) {
  try {
    const context = await requireApiContext();
    requireWorkspacePermission(context, permission);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/sign-in");
    }
    redirect("/dashboard?error=forbidden");
  }

  return children;
}
