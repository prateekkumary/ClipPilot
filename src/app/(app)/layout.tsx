import { AppShell } from "@/components/dashboard/app-shell";
import { RuntimeProvider } from "@/components/runtime-provider";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { env, isDemoMode } from "@/lib/env";
import {
  systemPermissionsFor,
  workspacePermissionsFor,
  type SystemRole,
  type WorkspaceRole,
} from "@/lib/abac";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();

  if (!isDemoMode && !session?.user?.id) {
    redirect("/sign-in");
  }

  if (!isDemoMode && session?.user?.isBanned) {
    redirect("/sign-in?error=banned");
  }

  let shell = {
    userName: session?.user?.name ?? "Creator",
    email: session?.user?.email ?? "",
    workspaceName: "Creator Studio",
    plan: "Starter",
    clipsUsed: 0,
    clipLimit: 20,
    systemRole: session?.user?.systemRole ?? "USER",
    workspaceRole: "VIEWER" as WorkspaceRole,
  };

  if (isDemoMode) {
    shell = {
      userName: "Jordan Miller",
      email: "jordan@creator.studio",
      workspaceName: "Jordan's Studio",
      plan: "Creator",
      clipsUsed: 48,
      clipLimit: 80,
      systemRole: env.DEMO_SYSTEM_ROLE,
      workspaceRole: env.DEMO_WORKSPACE_ROLE,
    };
  } else if (session?.user?.id) {
    const workspace = await db.workspace.findFirst({
      where: {
        OR: [
          { ownerId: session.user.id },
          { members: { some: { userId: session.user.id } } },
        ],
      },
      include: {
        billingPlan: true,
        members: {
          where: { userId: session.user.id },
          select: { role: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "asc" },
    });
    if (workspace) {
      shell = {
        ...shell,
        workspaceName: workspace.name,
        plan: titleCase(workspace.billingPlan?.tier ?? "STARTER"),
        clipsUsed: workspace.billingPlan?.clipsUsed ?? 0,
        clipLimit: workspace.billingPlan?.clipLimit ?? 20,
        systemRole: session?.user?.systemRole ?? "USER",
        workspaceRole:
          workspace.ownerId === session.user.id
            ? "OWNER"
            : (workspace.members[0]?.role ?? "VIEWER"),
      };
    }
  }

  return (
    <RuntimeProvider
      demo={isDemoMode}
      systemRole={shell.systemRole as SystemRole}
      workspaceRole={shell.workspaceRole}
      systemPermissions={systemPermissionsFor(shell.systemRole as SystemRole)}
      workspacePermissions={workspacePermissionsFor(shell.workspaceRole)}
    >
      <AppShell shell={shell}>{children}</AppShell>
    </RuntimeProvider>
  );
}

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}
