import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const appMode =
  process.env.APP_MODE ??
  (process.env.NODE_ENV === "production" ? "production" : "demo");

if (!["demo", "production"].includes(appMode)) {
  throw new Error('APP_MODE must be either "demo" or "production".');
}

for (const [idName, secretName] of [
  ["GOOGLE_AUTH_CLIENT_ID", "GOOGLE_AUTH_CLIENT_SECRET"],
  ["GITHUB_AUTH_CLIENT_ID", "GITHUB_AUTH_CLIENT_SECRET"],
  ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"],
  ["TIKTOK_CLIENT_ID", "TIKTOK_CLIENT_SECRET"],
  ["INSTAGRAM_CLIENT_ID", "INSTAGRAM_CLIENT_SECRET"],
]) {
  if (Boolean(process.env[idName]) !== Boolean(process.env[secretName])) {
    throw new Error(`${idName} and ${secretName} must be configured together.`);
  }
}

if (
  Boolean(process.env.MEDIA_WORKER_URL) !==
  Boolean(process.env.MEDIA_WORKER_SECRET)
) {
  throw new Error(
    "MEDIA_WORKER_URL and MEDIA_WORKER_SECRET must be configured together.",
  );
}

if (appMode === "production") {
  const required = [
    "APP_URL",
    "DATABASE_URL",
    "DIRECT_URL",
    "NEXTAUTH_URL",
    "NEXTAUTH_SECRET",
    "TOKEN_ENCRYPTION_KEY",
    "SUPER_ADMIN_EMAIL",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "CRON_SECRET",
  ];
  const missing = required.filter((name) => !process.env[name]);

  if (missing.length > 0) {
    throw new Error(
      `Production configuration is incomplete. Missing: ${missing.join(", ")}`,
    );
  }

  if (
    process.env.NEXTAUTH_SECRET.includes("replace-with") ||
    process.env.NEXTAUTH_SECRET.length < 32
  ) {
    throw new Error(
      "NEXTAUTH_SECRET must be a strong secret of at least 32 characters.",
    );
  }

  const encryptionKey = Buffer.from(
    process.env.TOKEN_ENCRYPTION_KEY,
    "base64",
  );
  if (encryptionKey.length !== 32) {
    throw new Error(
      "TOKEN_ENCRYPTION_KEY must be exactly 32 bytes encoded as base64.",
    );
  }
}

const root = process.cwd();
const candidates = [
  path.join(root, ".next", "standalone", "server.js"),
  path.join(root, "server.js"),
];
const serverPath = candidates.find(existsSync);

if (!serverPath) {
  throw new Error("Standalone build not found. Run `npm run build` first.");
}

await import(pathToFileURL(serverPath).href);
