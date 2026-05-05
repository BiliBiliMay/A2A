import { describe, expect, it } from "vitest";
import { buildAvailabilityArtifact } from "../a2a";

describe("A2A privacy", () => {
  it("builds availability artifacts without raw calendar details", () => {
    const artifact = buildAvailabilityArtifact([
      {
        start: new Date("2026-05-05T02:00:00.000Z"),
        end: new Date("2026-05-05T02:45:00.000Z"),
      },
    ]);

    expect(artifact).toEqual({
      type: "available_slots",
      available_slots: [
        {
          start: "2026-05-05T02:00:00.000Z",
          end: "2026-05-05T02:45:00.000Z",
        },
      ],
    });
    expect(JSON.stringify(artifact)).not.toMatch(/title|subject|description|body|location|attendees|organizer/i);
  });
});
