import type { DefaultSession } from "next-auth";
import type { SystemRole } from "@/lib/abac";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      systemRole: SystemRole;
      isBanned: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    systemRole?: SystemRole;
    isBanned?: boolean;
  }
}
