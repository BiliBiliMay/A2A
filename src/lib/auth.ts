import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { getServerSession, type NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";
import CredentialsProvider from "next-auth/providers/credentials";
import { DEMO_USERS, isDemoUserEmail } from "./demoCalendar";
import { ensureAgentForUser, ensureDemoData } from "./demoData";
import { isDemoMode, isMicrosoftOAuthConfigured } from "./env";
import { prisma } from "./prisma";
import { encryptSecret } from "./tokenCrypto";

const microsoftScopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "User.Read",
  "Calendars.ReadBasic",
  "Calendars.ReadWrite",
].join(" ");

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/",
  },
  providers: [
    ...(isMicrosoftOAuthConfigured()
      ? [
          AzureADProvider({
            clientId: process.env.MICROSOFT_CLIENT_ID!,
            clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
            tenantId: process.env.MICROSOFT_TENANT_ID || "common",
            authorization: {
              params: {
                scope: microsoftScopes,
                prompt: "consent",
              },
            },
          }),
        ]
      : []),
    ...(isDemoMode()
      ? [
          CredentialsProvider({
            id: "demo",
            name: "Demo mode",
            credentials: {
              email: {
                label: "Demo email",
                type: "email",
                value: DEMO_USERS[0].email,
              },
            },
            async authorize(credentials) {
              const email = (credentials?.email || DEMO_USERS[0].email).toLowerCase();
              if (!isDemoUserEmail(email)) return null;
              await ensureDemoData();
              const user = await prisma.user.findUnique({ where: { email } });
              if (!user) return null;

              return {
                id: user.id,
                name: user.name,
                email: user.email,
                image: user.image,
              };
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account }) {
      if (account?.provider === "azure-ad") {
        account.access_token = encryptSecret(account.access_token) ?? undefined;
        account.refresh_token = encryptSecret(account.refresh_token) ?? undefined;
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { id: true, timezone: true, email: true, name: true, image: true },
        });
        session.user.id = token.sub;
        session.user.timezone = dbUser?.timezone ?? "Australia/Perth";
        session.user.email = dbUser?.email ?? session.user.email;
        session.user.name = dbUser?.name ?? session.user.name;
        session.user.image = dbUser?.image ?? session.user.image;
      }

      return session;
    },
  },
  events: {
    async createUser({ user }) {
      await ensureAgentForUser(user.id, user.name);
    },
    async linkAccount({ account }) {
      if (account.provider !== "azure-ad") return;

      await prisma.account.update({
        where: {
          provider_providerAccountId: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        },
        data: {
          access_token: encryptSecret(account.access_token),
          refresh_token: encryptSecret(account.refresh_token),
        },
      });
    },
  },
};

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { agent: true, accounts: true },
  });
  if (!user) return null;
  if (!user.agent) {
    await ensureAgentForUser(user.id, user.name);
    return prisma.user.findUnique({
      where: { id: user.id },
      include: { agent: true, accounts: true },
    });
  }

  return user;
}

export async function requireCurrentUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required");
  }
  await ensureAgentForUser(user.id, user.name);
  return prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    include: { agent: true, accounts: true },
  });
}
