import { DefaultSession, DefaultUser } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      isPremium: boolean;
      subscriptionStatus?: string | null;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id: number;
    isPremium: boolean;
    subscriptionStatus?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: number;
    isPremium: boolean;
    subscriptionStatus?: string | null;
  }
}

export {}; // 🔴 ESTO ES OBLIGATORIO
