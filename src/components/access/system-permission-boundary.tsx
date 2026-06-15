import { redirect } from "next/navigation";
import type { SystemPermission } from "@/lib/abac";
import {
  ApiError,
  requireAdminContext,
  requireSystemPermission,
} from "@/lib/api";

export async function SystemPermissionBoundary({
  permission,
  children,
}: {
  permission: SystemPermission;
  children: React.ReactNode;
}) {
  try {
    const context = await requireAdminContext();
    requireSystemPermission(context, permission);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/sign-in");
    }
    redirect("/admin?error=forbidden");
  }

  return children;
}
