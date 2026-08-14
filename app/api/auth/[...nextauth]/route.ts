// app/api/auth/[...nextauth]/route.ts
export const runtime = "nodejs";

import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { reconcileUserPremiumSubscription } from "@/lib/stripeFulfillment";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) {
          throw new Error("Missing credentials");
        }

        const email = credentials.email.trim().toLowerCase();

        const user = await prisma.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
        });

        if (!user) {
          throw new Error("User not found");
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error("Invalid password");
        }

        const freshUser = await reconcileUserPremiumSubscription(user).catch(
          (error) => {
            console.error("Stripe subscription reconciliation failed:", error);
            return user;
          }
        );

        return {
          id: Number(freshUser.id),
          email: freshUser.email,
          name: freshUser.name || "",
          isPremium: freshUser.isPremium,
          subscriptionStatus: freshUser.subscriptionStatus,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-next-auth.session-token"
          : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: SESSION_MAX_AGE_SECONDS,
      },
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = Number(user.id);
        token.isPremium = user.isPremium;
        token.subscriptionStatus = user.subscriptionStatus;
      } else if (token.email) {
        const storedUser = await prisma.user.findUnique({
          where: { email: String(token.email) },
          select: {
            id: true,
            isPremium: true,
            name: true,
            subscriptionStatus: true,
            stripeCustomerId: true,
            stripeSubscriptionId: true,
          },
        });
        const freshUser = storedUser
          ? await reconcileUserPremiumSubscription(storedUser).catch((error) => {
              console.error("Stripe subscription reconciliation failed:", error);
              return storedUser;
            })
          : null;

        if (freshUser) {
          token.id = freshUser.id;
          token.name = freshUser.name || token.name;
          token.isPremium = freshUser.isPremium;
          token.subscriptionStatus = freshUser.subscriptionStatus;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        (session.user as typeof session.user & { isPremium: boolean }).isPremium =
          Boolean(token.isPremium);
        (
          session.user as typeof session.user & {
            subscriptionStatus?: string | null;
          }
        ).subscriptionStatus =
          typeof token.subscriptionStatus === "string"
            ? token.subscriptionStatus
            : null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
