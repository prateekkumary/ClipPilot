import assert from "node:assert/strict";

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const systemRole = process.env.ROLE_SMOKE_SYSTEM_ROLE;
const workspaceRole = process.env.ROLE_SMOKE_WORKSPACE_ROLE;

if (!systemRole || !workspaceRole) {
  throw new Error(
    "Set ROLE_SMOKE_SYSTEM_ROLE and ROLE_SMOKE_WORKSPACE_ROLE to match the server.",
  );
}

const systemAdmin = ["SUPER_ADMIN", "ADMIN"].includes(systemRole);
const superAdmin = systemRole === "SUPER_ADMIN";
const workspaceAdmin = ["OWNER", "ADMIN"].includes(workspaceRole);
const workspaceEditor = [...["OWNER", "ADMIN", "EDITOR"]].includes(
  workspaceRole,
);

await expectPage("/dashboard", 200);
await expectPage("/admin", systemAdmin ? 200 : 307, "/dashboard");
await expectPage(
  "/admin/audit",
  superAdmin ? 200 : 307,
  systemAdmin ? "/admin?error=forbidden" : "/dashboard",
);
await expectPage("/billing", workspaceAdmin ? 200 : 307, "/dashboard?error=forbidden");
await expectPage(
  "/clips/generate",
  workspaceEditor ? 200 : 307,
  "/dashboard?error=forbidden",
);

await expectJson("/api/admin/stats", {}, systemAdmin ? 200 : 403);
await expectJson("/api/admin/audit", {}, superAdmin ? 200 : 403);
await expectJson(
  "/api/admin/users/demo-user-2",
  {
    method: "PATCH",
    body: JSON.stringify({ action: "setRole", systemRole: "ADMIN" }),
  },
  superAdmin ? 200 : 403,
);
await expectJson("/api/billing", {}, workspaceAdmin ? 200 : 403);
await expectJson(
  "/api/clips/generate",
  {
    method: "POST",
    body: JSON.stringify({ videoId: "v-1", requestedCount: 1 }),
  },
  workspaceEditor ? 202 : 403,
);
await expectJson(
  "/api/schedule",
  {
    method: "POST",
    headers: { "idempotency-key": `role-smoke-${Date.now()}` },
    body: JSON.stringify({
      clipId: "c-1",
      platform: "instagram",
      scheduledFor: new Date(Date.now() + 10 * 60_000).toISOString(),
      title: "Role smoke test",
    }),
  },
  workspaceEditor ? 201 : 403,
);
await expectJson(
  "/api/clips/c-1",
  {
    method: "PATCH",
    body: JSON.stringify({ title: "Role smoke clip" }),
  },
  workspaceEditor ? 200 : 403,
);
await expectJson(
  "/api/settings",
  {
    method: "PATCH",
    body: JSON.stringify({
      section: "workspace",
      name: "Role Smoke Workspace",
      timezone: "UTC",
    }),
  },
  workspaceAdmin ? 200 : 403,
);
await expectJson(
  "/api/socials/connect",
  {
    method: "POST",
    body: JSON.stringify({ platform: "instagram" }),
  },
  workspaceAdmin ? 200 : 403,
);

console.log(`Access smoke passed for ${systemRole}/${workspaceRole}.`);

async function expectPage(path, expectedStatus, redirectTarget) {
  const response = await fetch(new URL(path, baseUrl), {
    redirect: "manual",
    headers: { "user-agent": "clipflow-access-smoke/1.0" },
  });
  if (expectedStatus === 307 && response.status === 200) {
    const body = await response.text();
    assert.match(
      body,
      new RegExp(
        `(?:__next-page-redirect|NEXT_REDIRECT).*${escapeRegExp(redirectTarget)}`,
        "s",
      ),
      `${path} did not include the expected streamed access redirect`,
    );
    return;
  }
  assert.equal(
    response.status,
    expectedStatus,
    `${path} returned ${response.status}, expected ${expectedStatus}`,
  );
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function expectJson(path, init, expectedStatus) {
  const response = await fetch(new URL(path, baseUrl), {
    ...init,
    headers: {
      "content-type": "application/json",
      "user-agent": "clipflow-access-smoke/1.0",
      ...(init.headers ?? {}),
    },
  });
  const payload = await response.json();
  assert.equal(
    response.status,
    expectedStatus,
    `${init.method ?? "GET"} ${path} returned ${response.status}, expected ${expectedStatus}: ${JSON.stringify(payload)}`,
  );
}
