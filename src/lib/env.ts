import "server-only";

import { z } from "zod";

const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().optional(),
);

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);

const optionalEmail = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.email().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_MODE: z.enum(["demo", "production"]).optional(),
    DEMO_SYSTEM_ROLE: z
      .enum(["SUPER_ADMIN", "ADMIN", "USER"])
      .default("SUPER_ADMIN"),
    DEMO_WORKSPACE_ROLE: z
      .enum(["OWNER", "ADMIN", "EDITOR", "VIEWER"])
      .default("OWNER"),
    APP_URL: optionalUrl,
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    DATABASE_URL: optionalString,
    DIRECT_URL: optionalString,
    NEXTAUTH_URL: optionalUrl,
    NEXTAUTH_SECRET: optionalString,
    TOKEN_ENCRYPTION_KEY: optionalString,
    GOOGLE_AUTH_CLIENT_ID: optionalString,
    GOOGLE_AUTH_CLIENT_SECRET: optionalString,
    GITHUB_AUTH_CLIENT_ID: optionalString,
    GITHUB_AUTH_CLIENT_SECRET: optionalString,
    UPSTASH_REDIS_REST_URL: optionalUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalString,
    CRON_SECRET: optionalString,
    YOUTUBE_CLIENT_ID: optionalString,
    YOUTUBE_CLIENT_SECRET: optionalString,
    OPENAI_API_KEY: optionalString,
    OPENAI_HIGHLIGHT_MODEL: z.string().default("gpt-5.4-mini"),
    MEDIA_WORKER_URL: optionalUrl,
    MEDIA_WORKER_SECRET: optionalString,
    // Google Cloud Storage
    GCS_PROJECT_ID: optionalString,
    GCS_BUCKET_NAME: optionalString,
    GCS_CLIENT_EMAIL: optionalString,
    GCS_PRIVATE_KEY: optionalString,
    GCS_KEY_FILE: optionalString,
    // Legacy AWS (kept for backward compat; prefer GCS)
    AWS_ACCESS_KEY_ID: optionalString,
    AWS_SECRET_ACCESS_KEY: optionalString,
    AWS_REGION: z.string().default("us-east-1"),
    S3_BUCKET_NAME: optionalString,
    // Super admin bootstrap email
    SUPER_ADMIN_EMAIL: optionalEmail,
    STRIPE_SECRET_KEY: optionalString,
    STRIPE_WEBHOOK_SECRET: optionalString,
    STRIPE_STARTER_MONTHLY_PRICE_ID: optionalString,
    STRIPE_STARTER_YEARLY_PRICE_ID: optionalString,
    STRIPE_CREATOR_MONTHLY_PRICE_ID: optionalString,
    STRIPE_CREATOR_YEARLY_PRICE_ID: optionalString,
    STRIPE_PRO_MONTHLY_PRICE_ID: optionalString,
    STRIPE_PRO_YEARLY_PRICE_ID: optionalString,
    TIKTOK_CLIENT_ID: optionalString,
    TIKTOK_CLIENT_SECRET: optionalString,
    INSTAGRAM_CLIENT_ID: optionalString,
    INSTAGRAM_CLIENT_SECRET: optionalString,
  })
  .superRefine((value, context) => {
    for (const [idName, secretName] of [
      ["GOOGLE_AUTH_CLIENT_ID", "GOOGLE_AUTH_CLIENT_SECRET"],
      ["GITHUB_AUTH_CLIENT_ID", "GITHUB_AUTH_CLIENT_SECRET"],
      ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"],
      ["TIKTOK_CLIENT_ID", "TIKTOK_CLIENT_SECRET"],
      ["INSTAGRAM_CLIENT_ID", "INSTAGRAM_CLIENT_SECRET"],
    ] as const) {
      if (Boolean(value[idName]) !== Boolean(value[secretName])) {
        context.addIssue({
          code: "custom",
          path: [value[idName] ? secretName : idName],
          message: `${idName} and ${secretName} must be configured together.`,
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join(", ");
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsed.data;

export const isDemoMode =
  env.APP_MODE === "demo" ||
  (env.APP_MODE === undefined && env.NODE_ENV !== "production");

export function assertProductionConfig() {
  if (isDemoMode) return;

  const required = {
    APP_URL: env.APP_URL,
    DATABASE_URL: env.DATABASE_URL,
    DIRECT_URL: env.DIRECT_URL,
    NEXTAUTH_URL: env.NEXTAUTH_URL,
    NEXTAUTH_SECRET: env.NEXTAUTH_SECRET,
    TOKEN_ENCRYPTION_KEY: env.TOKEN_ENCRYPTION_KEY,
    SUPER_ADMIN_EMAIL: env.SUPER_ADMIN_EMAIL,
    UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
    CRON_SECRET: env.CRON_SECRET,
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(
      `Production configuration is incomplete. Missing: ${missing.join(", ")}`,
    );
  }

  const placeholders = Object.entries(required)
    .filter(
      ([, value]) =>
        typeof value === "string" &&
        /(?:\.\.\.|generate-with|replace-with|example\.com|USER:PASSWORD)/i.test(
          value,
        ),
    )
    .map(([key]) => key);
  if (placeholders.length > 0) {
    throw new Error(
      `Production configuration still contains placeholders: ${placeholders.join(", ")}`,
    );
  }

  if (
    !env.NEXTAUTH_SECRET ||
    env.NEXTAUTH_SECRET.includes("replace-with") ||
    env.NEXTAUTH_SECRET.length < 32
  ) {
    throw new Error("NEXTAUTH_SECRET must be a strong secret of at least 32 characters.");
  }

  if (env.TOKEN_ENCRYPTION_KEY) {
    const encryptionKey = Buffer.from(env.TOKEN_ENCRYPTION_KEY, "base64");
    if (encryptionKey.length !== 32) {
      throw new Error(
        "TOKEN_ENCRYPTION_KEY must be exactly 32 bytes encoded as base64.",
      );
    }
  }

  for (const [name, value] of [["CRON_SECRET", env.CRON_SECRET]] as const) {
    if (!value || value.length < 32 || value.includes("replace-with")) {
      throw new Error(`${name} must be a strong secret of at least 32 characters.`);
    }
  }

  if (
    Boolean(env.MEDIA_WORKER_URL) !== Boolean(env.MEDIA_WORKER_SECRET)
  ) {
    throw new Error(
      "MEDIA_WORKER_URL and MEDIA_WORKER_SECRET must be configured together.",
    );
  }
  if (
    env.MEDIA_WORKER_SECRET &&
    (env.MEDIA_WORKER_SECRET.length < 32 ||
      env.MEDIA_WORKER_SECRET.includes("replace-with"))
  ) {
    throw new Error(
      "MEDIA_WORKER_SECRET must be a strong secret of at least 32 characters.",
    );
  }

  for (const [name, value] of [
    ["APP_URL", env.APP_URL],
    ["NEXTAUTH_URL", env.NEXTAUTH_URL],
    ["MEDIA_WORKER_URL", env.MEDIA_WORKER_URL],
  ] as const) {
    const url = value ? new URL(value) : null;
    if (url && url.protocol !== "https:" && !isLocalUrl(url)) {
      throw new Error(`${name} must use HTTPS outside local development.`);
    }
  }

  if (
    env.APP_URL &&
    env.NEXTAUTH_URL &&
    new URL(env.APP_URL).origin !== new URL(env.NEXTAUTH_URL).origin
  ) {
    throw new Error("APP_URL and NEXTAUTH_URL must use the same origin.");
  }
}

export function integrationConfigured(
  integration:
    | "googleAuth"
    | "youtube"
    | "openai"
    | "storage"
    | "billing"
    | "tiktok"
    | "instagram",
) {
  switch (integration) {
    case "googleAuth":
      return Boolean(
        env.GOOGLE_AUTH_CLIENT_ID && env.GOOGLE_AUTH_CLIENT_SECRET,
      );
    case "youtube":
      return Boolean(env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET);
    case "openai":
      return Boolean(env.OPENAI_API_KEY);
    case "storage":
      return Boolean(env.GCS_BUCKET_NAME && env.GCS_PROJECT_ID) ||
        Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.S3_BUCKET_NAME);
    case "billing":
      return Boolean(
        env.STRIPE_SECRET_KEY &&
          env.STRIPE_WEBHOOK_SECRET &&
          env.STRIPE_STARTER_MONTHLY_PRICE_ID &&
          env.STRIPE_STARTER_YEARLY_PRICE_ID &&
          env.STRIPE_CREATOR_MONTHLY_PRICE_ID &&
          env.STRIPE_CREATOR_YEARLY_PRICE_ID &&
          env.STRIPE_PRO_MONTHLY_PRICE_ID &&
          env.STRIPE_PRO_YEARLY_PRICE_ID,
      );
    case "tiktok":
      return Boolean(env.TIKTOK_CLIENT_ID && env.TIKTOK_CLIENT_SECRET);
    case "instagram":
      return Boolean(env.INSTAGRAM_CLIENT_ID && env.INSTAGRAM_CLIENT_SECRET);
  }
}

function isLocalUrl(url: URL) {
  return ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
}
