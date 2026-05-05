import { describe, expect, it } from "vitest";
import { parseMeetingPromptDeterministic } from "../meetingParser";

const now = new Date("2026-05-03T04:00:00.000Z");

describe("meeting parser", () => {
  it("parses a 45 minute next-week meeting with two participants and a topic", () => {
    const parsed = parseMeetingPromptDeterministic(
      "Schedule a 45 minute meeting with alice@example.com and bob@example.com next week about VTG proposal",
      { now, timezone: "Australia/Perth" },
    );

    expect(parsed.title).toBe("VTG proposal");
    expect(parsed.participants).toEqual(["alice@example.com", "bob@example.com"]);
    expect(parsed.durationMinutes).toBe(45);
    expect(parsed.timezone).toBe("Australia/Perth");
    expect(parsed.confidence).toBeGreaterThanOrEqual(0.8);
    expect(parsed.missingFields).toEqual([]);
    expect(parsed.dateRangeStart.toISOString()).toBe("2026-05-03T16:00:00.000Z");
    expect(parsed.dateRangeEnd.toISOString()).toBe("2026-05-08T15:59:59.999Z");
  });

  it("parses a 30 minute tomorrow afternoon meeting", () => {
    const parsed = parseMeetingPromptDeterministic(
      "Book 30 min with alice@example.com tomorrow afternoon",
      { now, timezone: "Australia/Perth" },
    );

    expect(parsed.title).toBe("Meeting");
    expect(parsed.participants).toEqual(["alice@example.com"]);
    expect(parsed.durationMinutes).toBe(30);
    expect(parsed.dateRangeStart.toISOString()).toBe("2026-05-04T04:00:00.000Z");
    expect(parsed.dateRangeEnd.toISOString()).toBe("2026-05-04T09:00:00.000Z");
  });

  it("parses a Friday project update prompt", () => {
    const parsed = parseMeetingPromptDeterministic(
      "Find a time with ben@example.com this Friday about project update",
      { now, timezone: "Australia/Perth" },
    );

    expect(parsed.title).toBe("project update");
    expect(parsed.participants).toEqual(["ben@example.com"]);
    expect(parsed.durationMinutes).toBe(30);
    expect(parsed.dateRangeStart.toISOString()).toBe("2026-05-08T01:00:00.000Z");
    expect(parsed.dateRangeEnd.toISOString()).toBe("2026-05-08T09:00:00.000Z");
  });

  it("reports missing participant and duration fields", () => {
    const parsed = parseMeetingPromptDeterministic("Schedule something next week", {
      now,
      timezone: "Australia/Perth",
    });

    expect(parsed.participants).toEqual([]);
    expect(parsed.durationMinutes).toBeNull();
    expect(parsed.missingFields).toEqual(expect.arrayContaining(["participants", "durationMinutes"]));
    expect(parsed.confidence).toBeLessThan(0.6);
  });
});
