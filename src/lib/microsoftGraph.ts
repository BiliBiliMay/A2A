import "server-only";

import { randomUUID } from "node:crypto";
import { getDemoBusyBlocks, isDemoUserEmail } from "./demoCalendar";
import { isDemoMode } from "./env";
import { prisma } from "./prisma";
import {
  busyBlocksToFreeSlots,
  DEFAULT_WORKING_HOURS,
  type TimeRange,
} from "./scheduling";
import { decryptSecret, encryptSecret } from "./tokenCrypto";

type CalendarEventInput = {
  subject: string;
  body?: string;
  start: Date;
  end: Date;
  timezone: string;
  attendees: string[];
  createTeamsMeeting?: boolean;
};

export async function getValidAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "azure-ad" },
  });

  if (!account?.access_token) {
    throw new Error("Microsoft calendar is not connected.");
  }

  const expiresAtMs = account.expires_at ? account.expires_at * 1000 : 0;
  if (expiresAtMs > Date.now() + 60_000) {
    return decryptSecret(account.access_token)!;
  }

  if (!account.refresh_token) {
    throw new Error("Graph token expired and no refresh token is available.");
  }

  const refreshed = await refreshAccessToken(decryptSecret(account.refresh_token)!);
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: encryptSecret(refreshed.access_token),
      refresh_token: encryptSecret(refreshed.refresh_token ?? decryptSecret(account.refresh_token)),
      expires_at: Math.floor(Date.now() / 1000) + refreshed.expires_in,
      token_type: refreshed.token_type,
      scope: refreshed.scope,
    },
  });

  return refreshed.access_token;
}

export async function getFreeBusySlots(
  userId: string,
  start: Date,
  end: Date,
  timezone: string,
): Promise<TimeRange[]> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  if (isDemoMode() && user.email && isDemoUserEmail(user.email)) {
    const busy = getDemoBusyBlocks(user.email, { start, end }, timezone);
    return busyBlocksToFreeSlots(busy, DEFAULT_WORKING_HOURS, { start, end }, timezone);
  }

  const token = await getValidAccessToken(userId);
  const response = await fetch("https://graph.microsoft.com/v1.0/me/calendar/getSchedule", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: `outlook.timezone="${timezone}"`,
    },
    body: JSON.stringify({
      schedules: [user.email],
      startTime: { dateTime: start.toISOString(), timeZone: "UTC" },
      endTime: { dateTime: end.toISOString(), timeZone: "UTC" },
      availabilityViewInterval: 15,
    }),
  });

  if (!response.ok) {
    throw new Error(`Microsoft Graph free/busy request failed (${response.status}).`);
  }

  const payload = await response.json();
  const scheduleItems = payload.value?.[0]?.scheduleItems ?? [];
  const busyBlocks = scheduleItems
    .filter((item: { status?: string }) => item.status !== "free")
    .map((item: { start: { dateTime: string }; end: { dateTime: string } }) => ({
      start: new Date(item.start.dateTime),
      end: new Date(item.end.dateTime),
    }));

  return busyBlocksToFreeSlots(busyBlocks, DEFAULT_WORKING_HOURS, { start, end }, timezone);
}

export async function createCalendarEvent(
  userId: string,
  input: CalendarEventInput,
): Promise<{ id: string; webLink?: string }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  if (isDemoMode() && user.email && isDemoUserEmail(user.email)) {
    return { id: `demo-event-${randomUUID()}` };
  }

  const token = await getValidAccessToken(userId);
  const response = await fetch("https://graph.microsoft.com/v1.0/me/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      subject: input.subject,
      body: {
        contentType: "HTML",
        content: input.body ?? "",
      },
      start: {
        dateTime: input.start.toISOString(),
        timeZone: "UTC",
      },
      end: {
        dateTime: input.end.toISOString(),
        timeZone: "UTC",
      },
      attendees: input.attendees.map((email) => ({
        emailAddress: { address: email },
        type: "required",
      })),
      isOnlineMeeting: input.createTeamsMeeting ?? true,
      onlineMeetingProvider: "teamsForBusiness",
    }),
  });

  if (!response.ok) {
    throw new Error(`Event creation failed (${response.status}).`);
  }

  const event = await response.json();
  return { id: event.id, webLink: event.webLink };
}

async function refreshAccessToken(refreshToken: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type?: string;
  scope?: string;
}> {
  const tenant = process.env.MICROSOFT_TENANT_ID || "common";
  const body = new URLSearchParams({
    client_id: process.env.MICROSOFT_CLIENT_ID ?? "",
    client_secret: process.env.MICROSOFT_CLIENT_SECRET ?? "",
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    scope: [
      "openid",
      "profile",
      "email",
      "offline_access",
      "User.Read",
      "Calendars.ReadBasic",
      "Calendars.ReadWrite",
    ].join(" "),
  });

  const response = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    throw new Error("Graph token expired and refresh failed.");
  }

  return response.json();
}
