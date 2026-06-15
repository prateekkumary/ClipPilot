// Attribute-Based Access Control
// System roles govern platform administration. Workspace roles govern tenant data.

export const SYSTEM_ROLES = ["SUPER_ADMIN", "ADMIN", "USER"] as const;
export const WORKSPACE_ROLES = ["OWNER", "ADMIN", "EDITOR", "VIEWER"] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

const SYSTEM_PERMISSIONS = {
  "users:list": ["SUPER_ADMIN", "ADMIN"],
  "users:read": ["SUPER_ADMIN", "ADMIN"],
  "users:create": ["SUPER_ADMIN"],
  "users:update": ["SUPER_ADMIN"],
  "users:ban": ["SUPER_ADMIN"],
  "users:unban": ["SUPER_ADMIN"],
  "users:setRole": ["SUPER_ADMIN"],
  "users:delete": ["SUPER_ADMIN"],
  "workspaces:list": ["SUPER_ADMIN", "ADMIN"],
  "workspaces:read": ["SUPER_ADMIN", "ADMIN"],
  "workspaces:delete": ["SUPER_ADMIN"],
  "workspaces:updatePlan": ["SUPER_ADMIN"],
  "system:stats": ["SUPER_ADMIN", "ADMIN"],
  "system:storage": ["SUPER_ADMIN", "ADMIN"],
  "system:logs": ["SUPER_ADMIN"],
} as const satisfies Record<string, readonly SystemRole[]>;

const WORKSPACE_PERMISSIONS = {
  "dashboard:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "clips:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "clips:create": ["OWNER", "ADMIN", "EDITOR"],
  "clips:update": ["OWNER", "ADMIN", "EDITOR"],
  "clips:delete": ["OWNER", "ADMIN"],
  "videos:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "videos:import": ["OWNER", "ADMIN", "EDITOR"],
  "videos:delete": ["OWNER", "ADMIN"],
  "scheduler:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "scheduler:create": ["OWNER", "ADMIN", "EDITOR"],
  "scheduler:update": ["OWNER", "ADMIN", "EDITOR"],
  "scheduler:delete": ["OWNER", "ADMIN"],
  "analytics:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "connections:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "connections:manage": ["OWNER", "ADMIN"],
  "billing:read": ["OWNER", "ADMIN"],
  "billing:manage": ["OWNER", "ADMIN"],
  "settings:read": ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
  "settings:update": ["OWNER", "ADMIN"],
  "settings:members": ["OWNER", "ADMIN"],
  "settings:delete": ["OWNER"],
  "generation:start": ["OWNER", "ADMIN", "EDITOR"],
  "generation:cancel": ["OWNER", "ADMIN"],
} as const satisfies Record<string, readonly WorkspaceRole[]>;

export type SystemPermission = keyof typeof SYSTEM_PERMISSIONS;
export type WorkspacePermission = keyof typeof WORKSPACE_PERMISSIONS;

export interface SystemAccessAttributes {
  actorId: string;
  targetUserId?: string;
  targetSystemRole?: SystemRole;
  requestedSystemRole?: SystemRole;
  activeSuperAdminCount?: number;
}

export interface WorkspaceAccessAttributes {
  actorId: string;
  workspaceOwnerId?: string;
  targetUserId?: string;
  requestedWorkspaceRole?: WorkspaceRole;
}

export function canSystem(
  systemRole: SystemRole,
  permission: SystemPermission,
): boolean {
  return (SYSTEM_PERMISSIONS[permission] as readonly SystemRole[]).includes(
    systemRole,
  );
}

export function canSystemAccess(
  systemRole: SystemRole,
  permission: SystemPermission,
  attributes: SystemAccessAttributes,
): boolean {
  if (!canSystem(systemRole, permission)) return false;

  const targetsSelf =
    attributes.targetUserId !== undefined &&
    attributes.targetUserId === attributes.actorId;
  if (
    targetsSelf &&
    ["users:ban", "users:unban", "users:setRole", "users:delete"].includes(
      permission,
    )
  ) {
    return false;
  }

  const removesLastSuperAdmin =
    attributes.targetSystemRole === "SUPER_ADMIN" &&
    (permission === "users:ban" ||
      permission === "users:delete" ||
      (permission === "users:setRole" &&
        attributes.requestedSystemRole !== "SUPER_ADMIN")) &&
    attributes.activeSuperAdminCount !== undefined &&
    attributes.activeSuperAdminCount <= 1;

  return !removesLastSuperAdmin;
}

export function canWorkspace(
  workspaceRole: WorkspaceRole,
  permission: WorkspacePermission,
): boolean {
  return (WORKSPACE_PERMISSIONS[permission] as readonly WorkspaceRole[]).includes(
    workspaceRole,
  );
}

export function canWorkspaceAccess(
  workspaceRole: WorkspaceRole,
  permission: WorkspacePermission,
  attributes: WorkspaceAccessAttributes,
): boolean {
  if (!canWorkspace(workspaceRole, permission)) return false;

  if (
    permission === "settings:members" &&
    (attributes.requestedWorkspaceRole === "OWNER" ||
      (attributes.workspaceOwnerId !== undefined &&
        attributes.targetUserId === attributes.workspaceOwnerId))
  ) {
    return false;
  }

  return true;
}

export function systemPermissionsFor(
  role: SystemRole,
): SystemPermission[] {
  return (Object.keys(SYSTEM_PERMISSIONS) as SystemPermission[]).filter(
    (permission) => canSystem(role, permission),
  );
}

export function workspacePermissionsFor(
  role: WorkspaceRole,
): WorkspacePermission[] {
  return (Object.keys(WORKSPACE_PERMISSIONS) as WorkspacePermission[]).filter(
    (permission) => canWorkspace(role, permission),
  );
}

export function isSuperAdmin(systemRole: SystemRole): boolean {
  return systemRole === "SUPER_ADMIN";
}

export function isSystemAdmin(systemRole: SystemRole): boolean {
  return systemRole === "SUPER_ADMIN" || systemRole === "ADMIN";
}

export function isWorkspaceAdmin(workspaceRole: WorkspaceRole): boolean {
  return workspaceRole === "OWNER" || workspaceRole === "ADMIN";
}

const SYSTEM_ROLE_RANK: Record<SystemRole, number> = {
  SUPER_ADMIN: 3,
  ADMIN: 2,
  USER: 1,
};

const WORKSPACE_ROLE_RANK: Record<WorkspaceRole, number> = {
  OWNER: 4,
  ADMIN: 3,
  EDITOR: 2,
  VIEWER: 1,
};

export function hasSystemRoleAtLeast(
  role: SystemRole,
  minimum: SystemRole,
): boolean {
  return SYSTEM_ROLE_RANK[role] >= SYSTEM_ROLE_RANK[minimum];
}

export function hasWorkspaceRoleAtLeast(
  role: WorkspaceRole,
  minimum: WorkspaceRole,
): boolean {
  return WORKSPACE_ROLE_RANK[role] >= WORKSPACE_ROLE_RANK[minimum];
}
