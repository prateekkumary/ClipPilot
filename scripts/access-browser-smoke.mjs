import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const systemRole = process.env.ROLE_SMOKE_SYSTEM_ROLE;
const workspaceRole = process.env.ROLE_SMOKE_WORKSPACE_ROLE;
const executablePath =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

if (!systemRole || !workspaceRole) {
  throw new Error(
    "Set ROLE_SMOKE_SYSTEM_ROLE and ROLE_SMOKE_WORKSPACE_ROLE to match the server.",
  );
}
if (!fs.existsSync(executablePath)) {
  throw new Error(`Chrome was not found at ${executablePath}.`);
}

const systemAdmin = ["SUPER_ADMIN", "ADMIN"].includes(systemRole);
const superAdmin = systemRole === "SUPER_ADMIN";
const workspaceAdmin = ["OWNER", "ADMIN"].includes(workspaceRole);
const workspaceEditor = ["OWNER", "ADMIN", "EDITOR"].includes(workspaceRole);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage();
const runtimeErrors = [];
page.on("pageerror", (error) => runtimeErrors.push(error.message));

try {
  await page.goto(new URL("/dashboard", baseUrl).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByText("Creator dashboard", { exact: true }).waitFor();
  await expectCount(
    page.getByRole("link", { name: /AI clip studio/ }),
    workspaceEditor ? 1 : 0,
  );
  await expectCount(
    page.getByRole("link", { name: "Billing", exact: true }),
    workspaceAdmin ? 1 : 0,
  );
  await expectCount(
    page.getByRole("link", { name: /Admin panel/ }),
    systemAdmin ? 1 : 0,
  );

  await page.goto(new URL("/scheduler", baseUrl).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByText("Content scheduler", { exact: true }).waitFor();
  await expectCount(
    page.getByRole("link", { name: "Schedule clip" }),
    workspaceEditor ? 1 : 0,
  );

  await page.goto(new URL("/connections/socials", baseUrl).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: "Social accounts" }).waitFor();
  await expectCount(
    page.getByRole("button", { name: "Admin access required" }),
    workspaceAdmin ? 0 : 3,
  );

  if (systemAdmin) {
    await page.goto(new URL("/admin/users", baseUrl).toString(), {
      waitUntil: "domcontentloaded",
    });
    await page.getByRole("heading", { name: "Users" }).waitFor();
    await expectCount(
      page.getByRole("button", { name: "Create user" }),
      superAdmin ? 1 : 0,
    );
    if (!superAdmin) {
      await page.getByText("Read only").first().waitFor();
    }

    await expectCount(
      page.getByRole("link", { name: "Audit log" }),
      superAdmin ? 1 : 0,
    );
    if (superAdmin) {
      await page.goto(new URL("/admin/audit", baseUrl).toString(), {
        waitUntil: "domcontentloaded",
      });
      await page.getByRole("heading", { name: "Audit log" }).waitFor();
    }
  }

  assert.deepEqual(runtimeErrors, []);
  console.log(`Access browser smoke passed for ${systemRole}/${workspaceRole}.`);
} finally {
  await browser.close();
}

async function expectCount(locator, expected) {
  assert.equal(await locator.count(), expected);
}
