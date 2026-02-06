import type { DefaultSession } from "next-auth";
import type { Role, ApprovalStatus } from "@prisma/client";

declare module "next-auth" {
  interface User {
    role?: Role;
    status?: ApprovalStatus;
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      status: ApprovalStatus;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    status?: ApprovalStatus;
  }
}
