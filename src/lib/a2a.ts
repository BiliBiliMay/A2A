import type { TimeRange } from "./scheduling";

export type A2AAvailabilityArtifact = {
  type: "available_slots";
  available_slots: Array<{
    start: string;
    end: string;
  }>;
};

export function buildAvailabilityArtifact(slots: TimeRange[]): A2AAvailabilityArtifact {
  return {
    type: "available_slots",
    available_slots: slots.map((slot) => ({
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
    })),
  };
}
