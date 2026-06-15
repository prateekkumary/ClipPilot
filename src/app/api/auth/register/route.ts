import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import { env, isDemoMode } from "@/lib/env";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128)
    .regex(/[a-z]/, "Password must include a lowercase letter.")
    .regex(/[A-Z]/, "Password must include an uppercase letter.")
    .regex(/[0-9]/, "Password must include a number."),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  await enforceRateLimit(request, "auth");
  const input = await parseJson(request, registerSchema);

  if (isDemoMode) {
    return NextResponse.json(
      { user: { id: "demo-user", email: input.email, name: input.name } },
      { status: 201 },
    );
  }

  const existing = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(409, "An account with this email already exists.", "EMAIL_EXISTS");
  }

  const passwordHash = await hash(input.password, 12);
  const slugBase =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 36) || "workspace";
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;
  const systemRole =
    env.SUPER_ADMIN_EMAIL?.toLowerCase() === input.email
      ? "SUPER_ADMIN"
      : "USER";

  const user = await db.$transaction(async (transaction) => {
    const createdUser = await transaction.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        systemRole,
      },
    });
    const workspace = await transaction.workspace.create({
      data: {
        name: `${input.name}'s Studio`,
        slug,
        ownerId: createdUser.id,
        members: {
          create: {
            userId: createdUser.id,
            role: "OWNER",
          },
        },
        billingPlan: {
          create: {
            tier: "STARTER",
            clipLimit: 20,
          },
        },
      },
    });
    return { ...createdUser, workspaceId: workspace.id };
  });

  return NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        workspaceId: user.workspaceId,
      },
    },
    { status: 201 },
  );
});
