import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isDemoMode } from "@/lib/env";

const protectedPrefixes = [
  "/dashboard",
  "/videos",
  "/clips",
  "/scheduler",
  "/analytics",
  "/billing",
  "/settings",
  "/connections",
  "/onboarding",
  "/admin",
];

export async function proxy(request: NextRequest) {
  if (isDemoMode) {
    return NextResponse.next();
  }

  const isProtected = protectedPrefixes.some((prefix) =>
    request.nextUrl.pathname.startsWith(prefix),
  );
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: request.nextUrl.protocol === "https:",
  });

  if (isProtected && !token) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set(
      "callbackUrl",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(signIn);
  }

  if (isProtected && token?.isBanned) {
    return NextResponse.redirect(new URL("/sign-in?error=banned", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/videos/:path*",
    "/clips/:path*",
    "/scheduler/:path*",
    "/analytics/:path*",
    "/billing/:path*",
    "/settings/:path*",
    "/connections/:path*",
    "/onboarding/:path*",
    "/admin/:path*",
  ],
};
