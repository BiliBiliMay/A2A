import { randomUUID } from "node:crypto";
import { buildAvailabilityArtifact } from "./a2a";
import { getDemoBusyBlocks, isDemoUserEmail } from "./demoCalendar";
import { parseMeetingPromptDeterministic } from "./meetingParser";
import {
  busyBlocksToFreeSlots,
  DEFAULT_WORKING_HOURS,
  intersectAvailability,
  rankSlots,
  type TimeRange,
} from "./scheduling";

export type DemoTaskStatus =
  | "parsing"
  | "contacting_agents"
  | "checking_calendars"
  | "ranking_slots"
  | "waiting_approval"
  | "confirmed"
  | "cancelled"
  | "failed";

export type DemoTask = {
  id: string;
  requesterEmail: string;
  rawPrompt: string;
  title: string;
  durationMinutes: number | null;
  status: DemoTaskStatus;
  statusHistory: DemoTaskStatus[];
  participants: Array<{
    email: string;
    status: "available" | "unsupported" | "failed";
    availabilityJson?: ReturnType<typeof buildAvailabilityArtifact>;
  }>;
  proposedSlots: TimeRange[];
  selectedStart?: Date;
  selectedEnd?: Date;
  createdEventId?: string;
  errorMessage?: string;
};

export async function createDemoSchedulingTask(input: {
  requesterEmail: string;
  rawPrompt: string;
  now?: Date;
}): Promise<DemoTask> {
  const statusHistory: DemoTaskStatus[] = ["parsing"];
  const parsed = parseMeetingPromptDeterministic(input.rawPrompt, {
    now: input.now,
    timezone: "Australia/Perth",
  });
  const task: DemoTask = {
    id: randomUUID(),
    requesterEmail: input.requesterEmail,
    rawPrompt: input.rawPrompt,
    title: parsed.title,
    durationMinutes: parsed.durationMinutes,
    status: "parsing",
    statusHistory,
    participants: [],
    proposedSlots: [],
  };

  if (parsed.missingFields.length > 0 || !parsed.durationMinutes) {
    return failTask(task, `Missing required meeting details: ${parsed.missingFields.join(", ")}`);
  }

  statusHistory.push("contacting_agents");
  const unsupported = parsed.participants.filter((email) => !isDemoUserEmail(email));
  if (unsupported.length > 0) {
    task.participants = parsed.participants.map((email) => ({
      email,
      status: isDemoUserEmail(email) ? "available" : "unsupported",
    }));
    return failTask(task, `External participants are not supported yet: ${unsupported.join(", ")}`);
  }

  statusHistory.push("checking_calendars");
  const dateRange = { start: parsed.dateRangeStart, end: parsed.dateRangeEnd };
  const availabilityLists: TimeRange[][] = [];
  const requesterBusy = getDemoBusyBlocks(input.requesterEmail, dateRange, parsed.timezone);
  availabilityLists.push(
    busyBlocksToFreeSlots(requesterBusy, DEFAULT_WORKING_HOURS, dateRange, parsed.timezone),
  );

  task.participants = parsed.participants.map((email) => {
    const busy = getDemoBusyBlocks(email, dateRange, parsed.timezone);
    const free = busyBlocksToFreeSlots(busy, DEFAULT_WORKING_HOURS, dateRange, parsed.timezone);
    availabilityLists.push(free);
    return {
      email,
      status: "available",
      availabilityJson: buildAvailabilityArtifact(free),
    };
  });

  statusHistory.push("ranking_slots");
  const common = intersectAvailability(availabilityLists, parsed.durationMinutes);
  task.proposedSlots = rankSlots(common, { timezone: parsed.timezone }).slice(0, 5);

  if (task.proposedSlots.length === 0) {
    return failTask(task, "No overlapping availability was found.");
  }

  statusHistory.push("waiting_approval");
  task.status = "waiting_approval";
  return task;
}

export function approveDemoTask(task: DemoTask): DemoTask {
  if (task.status !== "waiting_approval" || task.proposedSlots.length === 0) {
    return failTask({ ...task }, "Task is not waiting for approval.");
  }

  const selected = task.proposedSlots[0];
  return {
    ...task,
    status: "confirmed",
    statusHistory: [...task.statusHistory, "confirmed"],
    selectedStart: selected.start,
    selectedEnd: selected.end,
    createdEventId: `demo-event-${randomUUID()}`,
  };
}

export function cancelDemoTask(task: DemoTask): DemoTask {
  if (task.status === "confirmed") {
    return failTask({ ...task }, "Confirmed tasks cannot be cancelled in demo mode.");
  }

  return {
    ...task,
    status: "cancelled",
    statusHistory: [...task.statusHistory, "cancelled"],
  };
}

function failTask(task: DemoTask, errorMessage: string): DemoTask {
  return {
    ...task,
    status: "failed",
    statusHistory: [...task.statusHistory, "failed"],
    errorMessage,
  };
}
