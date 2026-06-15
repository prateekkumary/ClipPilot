import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env, isDemoMode } from "@/lib/env";

const localRequests = new Map<string, { count: number; resetAt: number }>();

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const limiters = redis
  ? {
      auth: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, "10 m"),
        prefix: "clipflow:auth",
      }),
      api: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(120, "1 m"),
        prefix: "clipflow:api",
      }),
      expensive: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, "1 h"),
        prefix: "clipflow:expensive",
      }),
    }
  : null;

export type RateLimitPolicy = "auth" | "api" | "expensive";

const localPolicy: Record<RateLimitPolicy, { limit: number; windowMs: number }> = {
  auth: { limit: 10, windowMs: 10 * 60 * 1000 },
  api: { limit: 120, windowMs: 60 * 1000 },
  expensive: { limit: 10, windowMs: 60 * 60 * 1000 },
};

export async function checkRateLimit(
  policy: RateLimitPolicy,
  identifier: string,
) {
  if (limiters) {
    return limiters[policy].limit(identifier);
  }

  if (!isDemoMode) {
    throw new Error("Distributed rate limiting is not configured.");
  }

  const now = Date.now();
  const config = localPolicy[policy];
  const key = `${policy}:${identifier}`;
  const current = localRequests.get(key);

  if (!current || current.resetAt <= now) {
    localRequests.set(key, { count: 1, resetAt: now + config.windowMs });
    return {
      success: true,
      limit: config.limit,
      remaining: config.limit - 1,
      reset: now + config.windowMs,
    };
  }

  current.count += 1;
  return {
    success: current.count <= config.limit,
    limit: config.limit,
    remaining: Math.max(0, config.limit - current.count),
    reset: current.resetAt,
  };
}
