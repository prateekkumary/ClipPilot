"use client";

import { createContext, useContext } from "react";
import type {
  SystemPermission,
  SystemRole,
  WorkspacePermission,
  WorkspaceRole,
} from "@/lib/abac";

type RuntimeContextValue = {
  demo: boolean;
  systemRole: SystemRole;
  workspaceRole: WorkspaceRole | null;
  systemPermissions: SystemPermission[];
  workspacePermissions: WorkspacePermission[];
  canSystem: (permission: SystemPermission) => boolean;
  canWorkspace: (permission: WorkspacePermission) => boolean;
};

const RuntimeContext = createContext<RuntimeContextValue>({
  demo: false,
  systemRole: "USER",
  workspaceRole: null,
  systemPermissions: [],
  workspacePermissions: [],
  canSystem: () => false,
  canWorkspace: () => false,
});

export function RuntimeProvider({
  demo,
  systemRole = "USER",
  workspaceRole = null,
  systemPermissions = [],
  workspacePermissions = [],
  children,
}: {
  demo: boolean;
  systemRole?: SystemRole;
  workspaceRole?: WorkspaceRole | null;
  systemPermissions?: SystemPermission[];
  workspacePermissions?: WorkspacePermission[];
  children: React.ReactNode;
}) {
  return (
    <RuntimeContext.Provider
      value={{
        demo,
        systemRole,
        workspaceRole,
        systemPermissions,
        workspacePermissions,
        canSystem: (permission) => systemPermissions.includes(permission),
        canWorkspace: (permission) => workspacePermissions.includes(permission),
      }}
    >
      {children}
    </RuntimeContext.Provider>
  );
}

export function useRuntime() {
  return useContext(RuntimeContext);
}
