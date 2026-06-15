import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const executablePath =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

if (!fs.existsSync(executablePath)) {
  throw new Error(
    `Chrome was not found at ${executablePath}. Set CHROME_PATH to a Chromium executable.`,
  );
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
});
const context = await browser.newContext({ acceptDownloads: true });
const runtimeErrors = [];

try {
  const mobile = await context.newPage();
  mobile.setViewportSize({ width: 390, height: 844 });
  monitor(mobile);
  await mobile.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await mobile.getByRole("button", { name: "Open navigation" }).click();
  await mobile
    .getByRole("navigation")
    .getByRole("link", { name: "Features" })
    .click();
  assert.match(mobile.url(), /#features$/);
  await mobile.close();
  console.log("ok landing mobile navigation");

  const page = await context.newPage();
  monitor(page);

  await open(page, "/dashboard", "Overview");
  await page.getByRole("link", { name: "Generate clips" }).first().click();
  await page.waitForURL(/\/clips\/generate/);
  console.log("ok dashboard navigation");

  await open(page, "/videos", "YouTube videos");
  await page.getByRole("button", { name: "List view" }).click();
  assert.equal(
    await page.getByRole("button", { name: "List view" }).getAttribute("aria-pressed"),
    "true",
  );
  await page.getByRole("button", { name: "Grid view" }).click();
  console.log("ok video search and view controls");

  await open(page, "/scheduler", "Content scheduler");
  const calendarRange = page.locator("main").getByText(/–/).first();
  const originalRange = await calendarRange.textContent();
  await page.getByRole("button", { name: "Next week" }).click();
  assert.notEqual(await calendarRange.textContent(), originalRange);
  await page.getByRole("button", { name: "Today" }).click();
  await page
    .getByRole("button", { name: /The idea is not the hard part/ })
    .click();
  assert.equal(
    await page.locator("#schedule-form select").first().inputValue(),
    "c-1",
  );
  await page
    .getByRole("combobox", { name: "Filter scheduled posts" })
    .selectOption("SCHEDULED");
  await page.getByRole("button", { name: "Timing guide" }).click();
  console.log("ok scheduler navigation, filtering, and clip selection");

  await open(page, "/analytics", "Analytics");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /^clipflow-analytics-.*\.csv$/);
  console.log("ok analytics CSV export");

  await open(page, "/billing", "Billing & usage");
  await page.getByRole("button", { name: "Toggle yearly billing" }).click();
  assert.equal(
    await page
      .getByRole("button", { name: "Toggle yearly billing" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.getByRole("button", { name: "Choose Pro" }).click();
  console.log("ok billing period and plan controls");

  await open(page, "/clips/generate", "Create clips from any video");
  await page.getByLabel("Target duration").selectOption("15-30");
  await page.getByLabel("Caption style").selectOption("karaoke");
  await page.getByLabel("Content focus").selectOption("educational");
  await page.getByText("Smart face tracking").click();
  const generationRequest = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/clips/generate") &&
      request.method() === "POST",
  );
  await page.getByRole("button", { name: "Generate 6 clips" }).click();
  const request = await generationRequest;
  assert.deepEqual(request.postDataJSON().preferences, {
    targetDuration: "15-30",
    captionStyle: "karaoke",
    contentFocus: "educational",
    faceTracking: false,
  });
  console.log("ok AI generation preference controls");

  await open(page, "/settings?tab=workspace", "Settings");
  await page.getByRole("textbox", { name: "Team member email" }).fill(
    "editor@example.com",
  );
  await page.getByRole("button", { name: "Add member" }).click();
  await page.getByText("editor@example.com").first().waitFor();
  console.log("ok workspace team controls");

  await open(page, "/clips/c-1", "Clip intelligence");
  await page.getByRole("button", { name: "Edit captions" }).click();
  const captionEditor = page.getByRole("textbox", {
    name: "One timed caption segment per line",
  });
  await captionEditor.fill("A stronger opening line.\nA clear second caption.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Clip changes saved").waitFor();
  await page.getByRole("button", { name: "Regenerate" }).click();
  await page.waitForURL(/\/clips\/generate\?video=v-1&job=/);
  await page.getByRole("heading", { name: "Finding your best moments" }).waitFor();
  console.log("ok clip caption save and regeneration");

  assert.deepEqual(runtimeErrors, []);
  console.log(`Browser smoke passed against ${baseUrl}.`);
} finally {
  await context.close();
  await browser.close();
}

async function open(page, path, text) {
  const response = await page.goto(new URL(path, baseUrl).toString(), {
    waitUntil: "domcontentloaded",
  });
  assert(response, `${path} did not return a navigation response.`);
  assert(response.status() < 400, `${path} returned HTTP ${response.status()}.`);
  await page.getByText(text, { exact: true }).first().waitFor();
}

function monitor(page) {
  page.on("pageerror", (error) => {
    runtimeErrors.push(`pageerror at ${page.url()}: ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      runtimeErrors.push(`${response.status()} ${response.url()}`);
    }
  });
}
