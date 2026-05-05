import { describe, expect, it } from "vitest";
import {
  busyBlocksToFreeSlots,
  intersectAvailability,
  rankSlots,
  type TimeRange,
} from "../scheduling";

const dateRange = {
  start: new Date("2026-05-04T00:00:00.000Z"),
  end: new Date("2026-05-05T23:59:59.999Z"),
};

describe("scheduling", () => {
  it("converts busy blocks into working-hour free slots without leaking event details", () => {
    const free = busyBlocksToFreeSlots(
      [
        {
          start: new Date("2026-05-05T02:00:00.000Z"),
          end: new Date("2026-05-05T03:00:00.000Z"),
        },
      ],
      {
        start: "09:00",
        end: "17:00",
        daysOfWeek: [1, 2, 3, 4, 5],
        avoid: [{ start: "12:00", end: "13:00" }],
      },
      dateRange,
      "Australia/Perth",
    );

    expect(free).toContainEqual({
      start: new Date("2026-05-05T01:00:00.000Z"),
      end: new Date("2026-05-05T02:00:00.000Z"),
    });
    expect(free).toContainEqual({
      start: new Date("2026-05-05T03:00:00.000Z"),
      end: new Date("2026-05-05T04:00:00.000Z"),
    });
    expect(JSON.stringify(free)).not.toMatch(/title|description|location|attendees/i);
  });

  it("excludes lunch from free slots", () => {
    const free = busyBlocksToFreeSlots(
      [],
      {
        start: "09:00",
        end: "17:00",
        daysOfWeek: [1, 2, 3, 4, 5],
        avoid: [{ start: "12:00", end: "13:00" }],
      },
      dateRange,
      "Australia/Perth",
    );

    expect(free).not.toContainEqual({
      start: new Date("2026-05-05T04:00:00.000Z"),
      end: new Date("2026-05-05T05:00:00.000Z"),
    });
  });

  it("intersects participant availability into duration-sized slots", () => {
    const lists: TimeRange[][] = [
      [{ start: new Date("2026-05-05T01:00:00.000Z"), end: new Date("2026-05-05T04:00:00.000Z") }],
      [{ start: new Date("2026-05-05T02:00:00.000Z"), end: new Date("2026-05-05T05:00:00.000Z") }],
      [{ start: new Date("2026-05-05T02:15:00.000Z"), end: new Date("2026-05-05T03:30:00.000Z") }],
    ];

    const slots = intersectAvailability(lists, 45);

    expect(slots[0]).toEqual({
      start: new Date("2026-05-05T02:15:00.000Z"),
      end: new Date("2026-05-05T03:00:00.000Z"),
    });
    expect(slots).toHaveLength(3);
  });

  it("ranks earlier slots while avoiding first thing in the morning", () => {
    const ranked = rankSlots(
      [
        { start: new Date("2026-05-05T01:00:00.000Z"), end: new Date("2026-05-05T01:45:00.000Z") },
        { start: new Date("2026-05-05T02:00:00.000Z"), end: new Date("2026-05-05T02:45:00.000Z") },
        { start: new Date("2026-05-06T02:00:00.000Z"), end: new Date("2026-05-06T02:45:00.000Z") },
      ],
      { timezone: "Australia/Perth" },
    );

    expect(ranked[0].start.toISOString()).toBe("2026-05-05T02:00:00.000Z");
    expect(ranked[1].start.toISOString()).toBe("2026-05-05T01:00:00.000Z");
  });
});
