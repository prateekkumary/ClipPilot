import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

interface OAuthState {
  provider: "youtube" | "tiktok" | "instagram";
  userId: string;
  workspaceId: string;
  nonce: string;
  expiresAt: number;
}

function getSigningSecret() {
  if (!env.NEXTAUTH_SECRET) {
    throw new Error("NEXTAUTH_SECRET is required for OAuth state signing.");
  }
  return env.NEXTAUTH_SECRET;
}

export function createOAuthState(
  input: Omit<OAuthState, "nonce" | "expiresAt">,
) {
  const state: OAuthState = {
    ...input,
    nonce: crypto.randomUUID(),
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const signature = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyOAuthState(
  value: string,
  expectedProvider: OAuthState["provider"],
) {
  const [payload, signature] = value.split(".");
  if (!payload || !signature) {
    throw new Error("OAuth state is malformed.");
  }
  const expected = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    throw new Error("OAuth state signature is invalid.");
  }

  const state = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8"),
  ) as OAuthState;
  if (state.provider !== expectedProvider || state.expiresAt < Date.now()) {
    throw new Error("OAuth state is invalid or expired.");
  }
  return state;
}
