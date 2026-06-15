import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { isDemoMode } from "@/lib/env";
import { AdminShell } from "@/components/admin/admin-shell";
import { RuntimeProvider } from "@/components/runtime-provider";
import {
  systemPermissionsFor,
  type SystemRole,
} from "@/lib/abac";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  if (session.user.isBanned) {
    redirect("/sign-in?error=banned");
  }

  const systemRole = session.user.systemRole ?? "USER";

  if (!["SUPER_ADMIN", "ADMIN"].includes(systemRole)) {
    redirect("/dashboard");
  }

  return (
    <RuntimeProvider
      demo={isDemoMode}
      systemRole={systemRole as SystemRole}
      systemPermissions={systemPermissionsFor(systemRole as SystemRole)}
    >
      <AdminShell
        user={{
          name: session.user.name ?? "Admin",
          email: session.user.email ?? "",
          systemRole,
        }}
      >
        {children}
      </AdminShell>
    </RuntimeProvider>
  );
}
