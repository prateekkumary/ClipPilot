import { compare } from "bcryptjs";
import type { NextAuthOptions, Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GitHubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { db } from "@/lib/db";
import { env, isDemoMode } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import type { SystemRole } from "@/lib/abac";

const DUMMY_PASSWORD_HASH =
  "$2b$12$vWQZbaBzQ0bBbcS20F57DOfZkuBph2CeW4cVCLbd0J2x9mJwb5o8O";

const providers: NextAuthOptions["providers"] = [
  CredentialsProvider({
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, request) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;

      if (!email || !password) return null;

      const forwardedFor = request.headers?.["x-forwarded-for"];
      const ip = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : forwardedFor?.split(",")[0]?.trim() ?? "unknown";
      const rateLimit = await checkRateLimit("auth", `${ip}:${email}`);
      if (!rateLimit.success) return null;

      if (isDemoMode) {
        if (password.length < 8) return null;
        return {
          id: "demo-user",
          name: "Jordan Miller",
          email,
          image: null,
          systemRole: env.DEMO_SYSTEM_ROLE as SystemRole,
        };
      }

      const user = await db.user.findUnique({ where: { email } });
      const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
      const valid = await compare(password, hash);

      if (!user || !valid || user.isBanned) {
        if (user && !user.isBanned) {
          const attempts = user.failedLoginAttempts + 1;
          await db.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: attempts,
              lockedUntil:
                attempts >= 5
                  ? new Date(Date.now() + 15 * 60 * 1000)
                  : user.lockedUntil,
            },
          });
        }
        return null;
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        return null;
      }

      if (user.failedLoginAttempts > 0 || user.lockedUntil) {
        await db.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      } as { id: string; name: string | null; email: string; image: string | null };
    },
  }),
];

if (env.GOOGLE_AUTH_CLIENT_ID && env.GOOGLE_AUTH_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: env.GOOGLE_AUTH_CLIENT_ID,
      clientSecret: env.GOOGLE_AUTH_CLIENT_SECRET,
    }),
  );
}

if (env.GITHUB_AUTH_CLIENT_ID && env.GITHUB_AUTH_CLIENT_SECRET) {
  providers.push(
    GitHubProvider({
      clientId: env.GITHUB_AUTH_CLIENT_ID,
      clientSecret: env.GITHUB_AUTH_CLIENT_SECRET,
    }),
  );
}

export const authOptions: NextAuthOptions = {
  secret:
    env.NEXTAUTH_SECRET ??
    (isDemoMode
      ? "clipflow-mock-secret-change-before-production"
      : undefined),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/sign-in",
  },
  providers,
  callbacks: {
    async signIn({ user, account, profile }) {
      if (isDemoMode || account?.type !== "oauth" || !user.email) {
        return true;
      }
      if (
        account.provider === "google" &&
        (profile as { email_verified?: boolean } | undefined)?.email_verified !==
          true
      ) {
        return false;
      }

      const email = user.email.toLowerCase();
      const existing = await db.user.findUnique({
        where: { email },
        select: { id: true, isBanned: true },
      });

      if (existing?.isBanned) return false;

      if (!existing) {
        const slugBase =
          (user.name ?? email.split("@")[0])
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 36) || "workspace";
        const isSuperAdminEmail =
          env.SUPER_ADMIN_EMAIL && email === env.SUPER_ADMIN_EMAIL.toLowerCase();
        await db.$transaction(async (transaction) => {
          const createdUser = await transaction.user.create({
            data: {
              name: user.name,
              email,
              image: user.image,
              emailVerified: new Date(),
              systemRole: isSuperAdminEmail ? "SUPER_ADMIN" : "USER",
            },
          });
          await transaction.workspace.create({
            data: {
              name: `${user.name ?? "Creator"}'s Studio`,
              slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
              ownerId: createdUser.id,
              members: {
                create: { userId: createdUser.id, role: "OWNER" },
              },
              billingPlan: {
                create: { tier: "STARTER", clipLimit: 20 },
              },
            },
          });
        });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (isDemoMode) {
        token.systemRole = env.DEMO_SYSTEM_ROLE as SystemRole;
        token.isBanned = false;
        return token;
      }
      const email = user?.email?.toLowerCase() ?? token.email?.toLowerCase();
      if (email) {
        const databaseUser = await db.user.findUnique({
          where: { email },
          select: { id: true, systemRole: true, isBanned: true },
        });
        if (databaseUser) {
          token.sub = databaseUser.id;
          token.systemRole = databaseUser.systemRole as SystemRole;
          token.isBanned = databaseUser.isBanned;
        } else {
          token.systemRole = "USER";
          token.isBanned = true;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.systemRole = (token.systemRole as SystemRole) ?? "USER";
        session.user.isBanned = Boolean(token.isBanned);
      }
      return session;
    },
  },
};

export async function getCurrentSession(): Promise<Session | null> {
  if (isDemoMode) {
    return {
      user: {
        id: "demo-user",
        name: "Jordan Miller",
        email: "jordan@creator.studio",
        image: null,
        systemRole: env.DEMO_SYSTEM_ROLE as SystemRole,
        isBanned: false,
      },
      expires: "2099-12-31T23:59:59.999Z",
    };
  }

  const { getServerSession } = await import("next-auth");
  return getServerSession(authOptions);
}
