import { describe, expect, it } from "vitest";
import {
  approveDemoTask,
  cancelDemoTask,
  createDemoSchedulingTask,
} from "../demoTaskFlow";

const prompt =
  "Schedule a 45 minute meeting with alice@example.com and ben@example.com next week about VTG proposal";

describe("demo task flow", () => {
  it("moves a demo task from creation to waiting approval", async () => {
    const task = await createDemoSchedulingTask({
      requesterEmail: "hunter@example.com",
      rawPrompt: prompt,
      now: new Date("2026-05-03T04:00:00.000Z"),
    });

    expect(task.statusHistory).toEqual([
      "parsing",
      "contacting_agents",
      "checking_calendars",
      "ranking_slots",
      "waiting_approval",
    ]);
    expect(task.status).toBe("waiting_approval");
    expect(task.participants.map((participant) => participant.status)).toEqual(["available", "available"]);
    expect(task.proposedSlots.length).toBeGreaterThan(0);
  });

  it("fails with a helpful error for external participants", async () => {
    const task = await createDemoSchedulingTask({
      requesterEmail: "hunter@example.com",
      rawPrompt: "Schedule a 30 minute meeting with outside@example.com next week",
      now: new Date("2026-05-03T04:00:00.000Z"),
    });

    expect(task.status).toBe("failed");
    expect(task.errorMessage).toBe("External participants are not supported yet: outside@example.com");
  });

  it("approves a waiting task and marks it confirmed", async () => {
    const task = await createDemoSchedulingTask({
      requesterEmail: "hunter@example.com",
      rawPrompt: prompt,
      now: new Date("2026-05-03T04:00:00.000Z"),
    });

    const confirmed = approveDemoTask(task);

    expect(confirmed.status).toBe("confirmed");
    expect(confirmed.createdEventId).toMatch(/^demo-event-/);
    expect(confirmed.selectedStart?.toISOString()).toBe(task.proposedSlots[0].start.toISOString());
  });

  it("cancels a waiting task", async () => {
    const task = await createDemoSchedulingTask({
      requesterEmail: "hunter@example.com",
      rawPrompt: prompt,
      now: new Date("2026-05-03T04:00:00.000Z"),
    });

    const cancelled = cancelDemoTask(task);

    expect(cancelled.status).toBe("cancelled");
  });
});
