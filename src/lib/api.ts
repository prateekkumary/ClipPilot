import "server-only";

import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { env, isDemoMode } from "@/lib/env";
import { logger } from "@/lib/logger";
import { checkRateLimit, type RateLimitPolicy } from "@/lib/rate-limit";
import {
  canSystemAccess,
  canWorkspaceAccess,
  type SystemAccessAttributes,
  type SystemPermission,
  type SystemRole,
  type WorkspaceAccessAttributes,
  type WorkspacePermission,
  type WorkspaceRole,
} from "@/lib/abac";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "API_ERROR",
  ) {
    super(message);
  }
}

export interface ApiContext {
  userId: string;
  workspaceId: string;
  email: string;
  demo: boolean;
  role: WorkspaceRole;
  systemRole: SystemRole;
}

export function getRequestId(request: Request) {
  return request.headers.get("x-request-id") ?? crypto.randomUUID();
}

export function getClientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown"
  );
}

export async function enforceRateLimit(
  request: Request,
  policy: RateLimitPolicy,
  subject?: string,
) {
  const identifier = subject ?? getClientIp(request);
  const result = await checkRateLimit(policy, identifier);

  if (!result.success) {
    throw new ApiError(429, "Too many requests. Try again later.", "RATE_LIMITED");
  }

  return result;
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const requestUrl = new URL(request.url);
  const allowedOrigins = new Set([requestUrl.origin]);
  if (env.APP_URL) allowedOrigins.add(new URL(env.APP_URL).origin);
  if (env.NEXTAUTH_URL) allowedOrigins.add(new URL(env.NEXTAUTH_URL).origin);

  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    request.headers.get("host");
  const forwardedProtocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
    requestUrl.protocol.replace(":", "");
  if (forwardedHost && ["http", "https"].includes(forwardedProtocol)) {
    allowedOrigins.add(`${forwardedProtocol}://${forwardedHost}`);
  }

  if (!allowedOrigins.has(origin)) {
    throw new ApiError(403, "Cross-origin request rejected.", "INVALID_ORIGIN");
  }
}

export async function parseJson<T>(request: Request, schema: ZodType<T>) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.", "INVALID_JSON");
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid request.",
      "VALIDATION_ERROR",
    );
  }
  return parsed.data;
}

export async function requireApiContext(): Promise<ApiContext> {
  const session = await getCurrentSession();
  if (!session?.user?.id || !session.user.email) {
    throw new ApiError(401, "Authentication required.", "UNAUTHORIZED");
  }

  if (isDemoMode) {
    return {
      userId: session.user.id,
      workspaceId: "demo-workspace",
      email: session.user.email,
      demo: true,
      role: env.DEMO_WORKSPACE_ROLE,
      systemRole: env.DEMO_SYSTEM_ROLE,
    };
  }

  const [user, workspace] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, systemRole: true, isBanned: true },
    }),
    db.workspace.findFirst({
      where: {
        OR: [
          { ownerId: session.user.id },
          { members: { some: { userId: session.user.id } } },
        ],
      },
      select: {
        id: true,
        ownerId: true,
        members: {
          where: { userId: session.user.id },
          select: { role: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!user) {
    throw new ApiError(401, "Authentication is no longer valid.", "UNAUTHORIZED");
  }
  if (user.isBanned) {
    throw new ApiError(403, "This account has been suspended.", "ACCOUNT_BANNED");
  }
  if (!workspace) {
    throw new ApiError(403, "No accessible workspace found.", "NO_WORKSPACE");
  }

  return {
    userId: session.user.id,
    workspaceId: workspace.id,
    email: user.email,
    demo: false,
    role:
      workspace.ownerId === session.user.id
        ? "OWNER"
        : (workspace.members[0]?.role ?? "VIEWER"),
    systemRole: user.systemRole as SystemRole,
  };
}

export function requireWorkspacePermission(
  context: ApiContext,
  permission: WorkspacePermission,
  attributes: Omit<WorkspaceAccessAttributes, "actorId"> = {},
) {
  if (
    !canWorkspaceAccess(context.role, permission, {
      actorId: context.userId,
      ...attributes,
    })
  ) {
    throw new ApiError(
      403,
      `Workspace permission '${permission}' is required.`,
      "FORBIDDEN",
    );
  }
}

export function requireSystemPermission(
  context: Pick<ApiContext, "userId" | "systemRole">,
  permission: SystemPermission,
  attributes: Omit<SystemAccessAttributes, "actorId"> = {},
) {
  if (
    !canSystemAccess(context.systemRole, permission, {
      actorId: context.userId,
      ...attributes,
    })
  ) {
    throw new ApiError(
      403,
      `System permission '${permission}' is required.`,
      "FORBIDDEN",
    );
  }
}

export function requireWorkspaceAdmin(context: ApiContext) {
  requireWorkspacePermission(context, "settings:update");
}

export function requireWorkspaceEditor(context: ApiContext) {
  requireWorkspacePermission(context, "clips:update");
}

export function requireSystemAdmin(context: ApiContext) {
  requireSystemPermission(context, "system:stats");
}

export function requireSuperAdmin(context: ApiContext) {
  requireSystemPermission(context, "users:setRole");
}

/** Context for admin APIs that don't require a workspace */
export async function requireAdminContext(): Promise<Omit<ApiContext, "workspaceId" | "role">> {
  const session = await getCurrentSession();
  if (!session?.user?.id || !session.user.email) {
    throw new ApiError(401, "Authentication required.", "UNAUTHORIZED");
  }

  if (isDemoMode) {
    return {
      userId: session.user.id,
      email: session.user.email,
      demo: true,
      systemRole: env.DEMO_SYSTEM_ROLE,
    };
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, systemRole: true, isBanned: true },
  });
  if (!user) {
    throw new ApiError(401, "Authentication is no longer valid.", "UNAUTHORIZED");
  }
  if (user.isBanned) {
    throw new ApiError(403, "This account has been suspended.", "ACCOUNT_BANNED");
  }

  const systemRole = user.systemRole as SystemRole;
  if (!["SUPER_ADMIN", "ADMIN"].includes(systemRole)) {
    throw new ApiError(403, "System administrator access is required.", "FORBIDDEN");
  }

  return {
    userId: session.user.id,
    email: user.email,
    demo: false,
    systemRole,
  };
}

export function withApiHandler<TContext = unknown>(
  handler: (request: Request, context: TContext) => Promise<Response>,
) {
  return async (request: Request, context: TContext) => {
    const requestId = getRequestId(request);
    try {
      const response = await handler(request, context);
      response.headers.set("x-request-id", requestId);
      response.headers.set("cache-control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        return NextResponse.json(
          { error: error.message, code: error.code, requestId },
          {
            status: error.status,
            headers: { "cache-control": "no-store", "x-request-id": requestId },
          },
        );
      }

      logger.error("Unhandled API error", {
        requestId,
        path: new URL(request.url).pathname,
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        {
          error: "An unexpected error occurred.",
          code: "INTERNAL_ERROR",
          requestId,
        },
        {
          status: 500,
          headers: { "cache-control": "no-store", "x-request-id": requestId },
        },
      );
    }
  };
}
