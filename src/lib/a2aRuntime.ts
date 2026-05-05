import "server-only";

import type { Prisma } from "@prisma/client";
import { appBaseUrl } from "./env";
import { getFreeBusySlots } from "./microsoftGraph";
import { prisma } from "./prisma";
import type { TimeRange } from "./scheduling";
import { buildAvailabilityArtifact } from "./a2a";

export type A2AMessagePayload = {
  messageId: string;
  role: "agent" | "user";
  parts: Array<
    | {
        type: "data";
        data: Record<string, unknown>;
      }
    | {
        type: "text";
        text: string;
      }
  >;
  metadata?: Record<string, unknown>;
};

export function isInternalA2ARequest(request: Request): boolean {
  const configuredSecret = process.env.AGENTMEET_INTERNAL_SECRET;
  const provided = request.headers.get("x-agentmeet-internal");

  if (configuredSecret) {
    return provided === configuredSecret;
  }

  return process.env.NODE_ENV !== "production" && provided === "agentmeet-dev-internal";
}

export async function getAppAgentCard() {
  return {
    name: "AgentMeet",
    description: "Personal agents that schedule meetings with each other.",
    url: `${appBaseUrl()}/.well-known/agent-card.json`,
    version: "0.1.0",
    protocol: "A2A-style MVP layer, not full A2A spec compliance",
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: true,
    },
    skills: [
      { id: "propose_meeting_slots", name: "Propose meeting slots" },
      { id: "confirm_meeting", name: "Confirm meeting" },
      { id: "create_meeting_agenda", name: "Create meeting agenda" },
    ],
  };
}

export async function getAgentCard(agentId: string) {
  const agent = await prisma.agent.findUniqueOrThrow({
    where: { id: agentId },
    include: { user: true },
  });

  return {
    name: agent.name,
    description: agent.description,
    url: `${appBaseUrl()}/api/a2a/agents/${agent.id}/message:send`,
    version: "0.1.0",
    owner: {
      name: agent.user.name,
      email: agent.user.email,
      timezone: agent.user.timezone,
    },
    capabilities: {
      privacySafeAvailability: true,
      fullA2ASpecCompliance: false,
    },
    skills: [{ id: "propose_meeting_slots", name: "Propose meeting slots" }],
  };
}

export async function handleA2AMessage(targetAgentId: string, payload: A2AMessagePayload) {
  const data = extractData(payload);
  const skill = String(data.skill ?? payload.metadata?.skill ?? "");

  if (skill !== "propose_meeting_slots") {
    throw new Error(`Unsupported A2A skill: ${skill || "unknown"}`);
  }

  const durationMinutes = Number(data.durationMinutes);
  const dateRangeStart = new Date(String(data.dateRangeStart));
  const dateRangeEnd = new Date(String(data.dateRangeEnd));
  const timezone = String(data.timezone || "Australia/Perth");
  const requesterAgentId = data.requesterAgentId ? String(data.requesterAgentId) : null;
  const meetingTaskId = data.meetingTaskId ? String(data.meetingTaskId) : null;
  const targetAgent = await prisma.agent.findUniqueOrThrow({
    where: { id: targetAgentId },
    include: { user: true },
  });

  await prisma.agentMessageLog.create({
    data: {
      meetingTaskId,
      fromAgentId: requesterAgentId,
      toAgentId: targetAgent.id,
      direction: "inbound",
      payloadJson: payload as unknown as Prisma.InputJsonValue,
    },
  });

  const availableSlots = await getFreeBusySlots(
    targetAgent.userId,
    dateRangeStart,
    dateRangeEnd,
    timezone,
  );
  const artifact = buildAvailabilityArtifact(availableSlots);
  const response = {
    id: `${meetingTaskId ?? payload.messageId}:${targetAgent.id}`,
    status: {
      state: "completed",
    },
    metadata: {
      skill,
      durationMinutes,
      timezone,
    },
    artifacts: [artifact],
  };

  await prisma.agentMessageLog.create({
    data: {
      meetingTaskId,
      fromAgentId: targetAgent.id,
      toAgentId: requesterAgentId,
      direction: "outbound",
      payloadJson: response as unknown as Prisma.InputJsonValue,
    },
  });

  return response;
}

export function artifactToTimeRanges(artifact: ReturnType<typeof buildAvailabilityArtifact>): TimeRange[] {
  return artifact.available_slots.map((slot) => ({
    start: new Date(slot.start),
    end: new Date(slot.end),
  }));
}

function extractData(payload: A2AMessagePayload): Record<string, unknown> {
  const part = payload.parts.find((candidate) => candidate.type === "data");
  if (part?.type === "data") {
    return part.data;
  }

  return payload.metadata ?? {};
}
