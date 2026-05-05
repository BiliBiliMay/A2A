import "server-only";

import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  artifactToTimeRanges,
  handleA2AMessage,
  type A2AMessagePayload,
} from "./a2aRuntime";
import { ensureAgentForUser } from "./demoData";
import { createCalendarEvent, getFreeBusySlots } from "./microsoftGraph";
import { parseMeetingPrompt } from "./meetingParser";
import { prisma } from "./prisma";
import { intersectAvailability, rankSlots, type TimeRange } from "./scheduling";

export const TASK_STATUSES = [
  "parsing",
  "contacting_agents",
  "checking_calendars",
  "ranking_slots",
  "waiting_approval",
  "confirmed",
  "failed",
  "cancelled",
] as const;

export async function createSchedulingTask(requesterUserId: string, rawPrompt: string) {
  const requester = await prisma.user.findUniqueOrThrow({
    where: { id: requesterUserId },
    include: { agent: true },
  });
  const requesterAgent = requester.agent ?? (await ensureAgentForUser(requester.id, requester.name));
  const parsed = await parseMeetingPrompt(rawPrompt, {
    timezone: requester.timezone,
  });
  let task = await prisma.meetingTask.create({
    data: {
      requesterUserId,
      rawPrompt,
      title: parsed.title,
      durationMinutes: parsed.durationMinutes,
      dateRangeStart: parsed.dateRangeStart,
      dateRangeEnd: parsed.dateRangeEnd,
      timezone: parsed.timezone,
      status: "parsing",
    },
  });

  await audit(requesterUserId, "task.created", { taskId: task.id, rawPrompt });

  if (parsed.missingFields.length > 0 || !parsed.durationMinutes) {
    return failTask(task.id, `Missing required meeting details: ${parsed.missingFields.join(", ")}`);
  }

  const participantRecords = await Promise.all(
    parsed.participants.map(async (email) => {
      const user = await prisma.user.findUnique({
        where: { email },
        include: { agent: true },
      });
      const agent = user ? user.agent ?? (await ensureAgentForUser(user.id, user.name)) : null;

      return prisma.meetingParticipant.create({
        data: {
          meetingTaskId: task.id,
          email,
          userId: user?.id,
          agentId: agent?.id,
          status: user && agent ? "pending" : "unsupported",
        },
        include: { user: true, agent: true },
      });
    }),
  );

  const unsupported = participantRecords
    .filter((participant) => participant.status === "unsupported")
    .map((participant) => participant.email);

  if (unsupported.length > 0) {
    return failTask(task.id, `External participants are not supported yet: ${unsupported.join(", ")}`);
  }

  task = await prisma.meetingTask.update({
    where: { id: task.id },
    data: { status: "contacting_agents" },
  });

  try {
    const dateRange = {
      start: parsed.dateRangeStart,
      end: parsed.dateRangeEnd,
    };
    const availabilityLists: TimeRange[][] = [];
    const requesterAvailability = await getFreeBusySlots(
      requester.id,
      dateRange.start,
      dateRange.end,
      parsed.timezone,
    );
    availabilityLists.push(requesterAvailability);

    await prisma.meetingTask.update({
      where: { id: task.id },
      data: { status: "checking_calendars" },
    });

    for (const participant of participantRecords) {
      if (!participant.agentId) continue;
      await prisma.meetingParticipant.update({
        where: { id: participant.id },
        data: { status: "checking_calendar" },
      });

      const message: A2AMessagePayload = {
        messageId: randomUUID(),
        role: "agent",
        metadata: { skill: "propose_meeting_slots" },
        parts: [
          {
            type: "data",
            data: {
              skill: "propose_meeting_slots",
              durationMinutes: parsed.durationMinutes,
              dateRangeStart: parsed.dateRangeStart.toISOString(),
              dateRangeEnd: parsed.dateRangeEnd.toISOString(),
              timezone: parsed.timezone,
              requesterAgentId: requesterAgent.id,
              meetingTaskId: task.id,
            },
          },
        ],
      };
      const response = await handleA2AMessage(participant.agentId, message);
      const artifact = response.artifacts[0];
      availabilityLists.push(artifactToTimeRanges(artifact));
      await prisma.meetingParticipant.update({
        where: { id: participant.id },
        data: {
          status: "available",
          availabilityJson: artifact as unknown as Prisma.InputJsonValue,
        },
      });
    }

    await prisma.meetingTask.update({
      where: { id: task.id },
      data: { status: "ranking_slots" },
    });

    const rankedSlots = rankSlots(
      intersectAvailability(availabilityLists, parsed.durationMinutes),
      { timezone: parsed.timezone },
    ).slice(0, 5);

    if (rankedSlots.length === 0) {
      return failTask(task.id, "No overlapping availability was found.");
    }

    await audit(requesterUserId, "task.availability_ranked", {
      taskId: task.id,
      proposedSlotCount: rankedSlots.length,
    });

    return prisma.meetingTask.update({
      where: { id: task.id },
      data: {
        status: "waiting_approval",
        proposedStart: rankedSlots[0].start,
        proposedEnd: rankedSlots[0].end,
        proposedSlotsJson: serializeSlots(rankedSlots),
      },
      include: taskInclude,
    });
  } catch (error) {
    return failTask(task.id, error instanceof Error ? error.message : "Scheduling task failed.");
  }
}

export async function listTasksForUser(userId: string) {
  return prisma.meetingTask.findMany({
    where: { requesterUserId: userId },
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      participants: true,
    },
  });
}

export async function getTaskForUser(userId: string, taskId: string) {
  return prisma.meetingTask.findFirst({
    where: { id: taskId, requesterUserId: userId },
    include: taskInclude,
  });
}

export async function approveTask(userId: string, taskId: string) {
  const task = await getTaskForUser(userId, taskId);
  if (!task) throw new Error("Task not found.");
  if (task.status !== "waiting_approval" || !task.proposedStart || !task.proposedEnd) {
    throw new Error("Task is not waiting for approval.");
  }

  const event = await createCalendarEvent(userId, {
    subject: task.title,
    body: `Scheduled by AgentMeet from prompt: ${escapeHtml(task.rawPrompt)}`,
    start: task.proposedStart,
    end: task.proposedEnd,
    timezone: task.timezone,
    attendees: task.participants.map((participant) => participant.email),
    createTeamsMeeting: true,
  });

  await audit(userId, "task.approved", { taskId, eventId: event.id });

  return prisma.meetingTask.update({
    where: { id: taskId },
    data: {
      status: "confirmed",
      selectedStart: task.proposedStart,
      selectedEnd: task.proposedEnd,
      createdEventId: event.id,
    },
    include: taskInclude,
  });
}

export async function cancelTask(userId: string, taskId: string) {
  const task = await getTaskForUser(userId, taskId);
  if (!task) throw new Error("Task not found.");
  if (task.status === "confirmed") throw new Error("Confirmed tasks cannot be cancelled.");

  await audit(userId, "task.cancelled", { taskId });
  return prisma.meetingTask.update({
    where: { id: taskId },
    data: { status: "cancelled" },
    include: taskInclude,
  });
}

export function deserializeSlots(value: Prisma.JsonValue | null): TimeRange[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((slot) => {
      if (!slot || typeof slot !== "object" || !("start" in slot) || !("end" in slot)) return null;
      return {
        start: new Date(String(slot.start)),
        end: new Date(String(slot.end)),
      };
    })
    .filter((slot): slot is TimeRange => Boolean(slot));
}

const taskInclude = {
  participants: {
    orderBy: { createdAt: "asc" as const },
  },
  messageLogs: {
    orderBy: { createdAt: "asc" as const },
  },
};

function serializeSlots(slots: TimeRange[]): Prisma.InputJsonValue {
  return slots.map((slot) => ({
    start: slot.start.toISOString(),
    end: slot.end.toISOString(),
  }));
}

async function failTask(taskId: string, errorMessage: string) {
  return prisma.meetingTask.update({
    where: { id: taskId },
    data: {
      status: "failed",
      errorMessage,
    },
    include: taskInclude,
  });
}

async function audit(userId: string | null, action: string, payloadJson: Prisma.InputJsonValue) {
  return prisma.auditLog.create({
    data: {
      userId,
      action,
      payloadJson,
    },
  });
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
