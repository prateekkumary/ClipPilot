import assert from "node:assert/strict";
import {
  canSystem,
  canSystemAccess,
  canWorkspace,
  canWorkspaceAccess,
} from "../src/lib/abac.ts";

assert.equal(canSystem("SUPER_ADMIN", "users:setRole"), true);
assert.equal(canSystem("ADMIN", "users:list"), true);
assert.equal(canSystem("ADMIN", "users:setRole"), false);
assert.equal(canSystem("USER", "system:stats"), false);

assert.equal(canWorkspace("VIEWER", "clips:read"), true);
assert.equal(canWorkspace("VIEWER", "clips:update"), false);
assert.equal(canWorkspace("EDITOR", "generation:start"), true);
assert.equal(canWorkspace("EDITOR", "settings:update"), false);
assert.equal(canWorkspace("ADMIN", "connections:manage"), true);
assert.equal(canWorkspace("ADMIN", "billing:manage"), true);
assert.equal(canWorkspace("ADMIN", "settings:delete"), false);
assert.equal(canWorkspace("OWNER", "settings:delete"), true);

assert.equal(
  canSystemAccess("SUPER_ADMIN", "users:delete", {
    actorId: "user-1",
    targetUserId: "user-1",
    targetSystemRole: "SUPER_ADMIN",
    activeSuperAdminCount: 2,
  }),
  false,
);
assert.equal(
  canSystemAccess("SUPER_ADMIN", "users:setRole", {
    actorId: "user-1",
    targetUserId: "user-2",
    targetSystemRole: "SUPER_ADMIN",
    requestedSystemRole: "ADMIN",
    activeSuperAdminCount: 1,
  }),
  false,
);
assert.equal(
  canSystemAccess("SUPER_ADMIN", "users:setRole", {
    actorId: "user-1",
    targetUserId: "user-2",
    targetSystemRole: "SUPER_ADMIN",
    requestedSystemRole: "ADMIN",
    activeSuperAdminCount: 2,
  }),
  true,
);
assert.equal(
  canWorkspaceAccess("ADMIN", "settings:members", {
    actorId: "user-2",
    workspaceOwnerId: "user-1",
    targetUserId: "user-1",
  }),
  false,
);

console.log("ABAC policy matrix passed.");
