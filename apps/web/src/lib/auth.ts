import { PrismaAdapter } from "@auth/prisma-adapter";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { SUPERADMIN_EMAIL } from "@/lib/config";
import { prisma } from "@/lib/db";

const isSuperadmin = (email?: string | null) =>
  Boolean(email && email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase());

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) {
        return false;
      }

      if (isSuperadmin(user.email)) {
        await prisma.user.upsert({
          where: { email: user.email },
          update: {
            role: "SUPERADMIN",
            status: "APPROVED",
          },
          create: {
            email: user.email,
            name: user.name ?? "Superadmin",
            image: user.image,
            role: "SUPERADMIN",
            status: "APPROVED",
          },
        });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as typeof session.user.role;
        session.user.status = token.status as typeof session.user.status;
      }
      return session;
    },
  },
};
