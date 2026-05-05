import { DEMO_USERS } from "./demoCalendar";
import { prisma } from "./prisma";

export async function ensureDemoData() {
  const users = [];

  for (const demoUser of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        timezone: demoUser.timezone,
      },
      create: {
        email: demoUser.email,
        name: demoUser.name,
        timezone: demoUser.timezone,
      },
    });

    await ensureAgentForUser(user.id, user.name ?? demoUser.name);
    users.push(user);
  }

  return users;
}

export async function ensureAgentForUser(userId: string, name?: string | null) {
  const slugBase = slugify(name ?? "agent");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const agentName = `${user.name ?? user.email ?? "User"}'s scheduling agent`;

  return prisma.agent.upsert({
    where: { userId },
    update: {
      name: agentName,
      description: "Personal scheduling agent for privacy-safe meeting coordination.",
    },
    create: {
      userId,
      name: agentName,
      slug: `${slugBase}-${userId.slice(0, 6)}`,
      description: "Personal scheduling agent for privacy-safe meeting coordination.",
    },
  });
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "agent";
}
