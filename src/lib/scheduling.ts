import { addDays, addMinutes, max as maxDate, min as minDate } from "date-fns";
import {
  localDateString,
  localWeekday,
  minutesSinceLocalMidnight,
  zonedDateTime,
} from "./dateTime";

export type TimeRange = {
  start: Date;
  end: Date;
};

export type WorkingHours = {
  start: string;
  end: string;
  daysOfWeek: number[];
  avoid?: Array<{ start: string; end: string }>;
};

export type RankingPreferences = {
  timezone: string;
};

const SLOT_STEP_MINUTES = 15;

export const DEFAULT_WORKING_HOURS: WorkingHours = {
  start: "09:00",
  end: "17:00",
  daysOfWeek: [1, 2, 3, 4, 5],
  avoid: [{ start: "12:00", end: "13:00" }],
};

export function busyBlocksToFreeSlots(
  busyBlocks: TimeRange[],
  workingHours: WorkingHours,
  dateRange: TimeRange,
  timezone: string,
): TimeRange[] {
  const blockers = busyBlocks.map(normalizeRange);
  const free: TimeRange[] = [];
  let cursor = zonedDateTime(localDateString(dateRange.start, timezone), "00:00", timezone);
  const lastDate = localDateString(dateRange.end, timezone);

  while (localDateString(cursor, timezone) <= lastDate) {
    const localDate = localDateString(cursor, timezone);
    const weekday = localWeekday(cursor, timezone);

    if (workingHours.daysOfWeek.includes(weekday)) {
      const workWindow = clipRange(
        {
          start: zonedDateTime(localDate, workingHours.start, timezone),
          end: zonedDateTime(localDate, workingHours.end, timezone),
        },
        dateRange,
      );

      if (workWindow) {
        const avoidBlocks = (workingHours.avoid ?? []).map((avoid) => ({
          start: zonedDateTime(localDate, avoid.start, timezone),
          end: zonedDateTime(localDate, avoid.end, timezone),
        }));

        free.push(...subtractRanges(workWindow, [...blockers, ...avoidBlocks]));
      }
    }

    cursor = addDays(cursor, 1);
  }

  return free.filter((range) => range.end > range.start).sort(sortByStart);
}

export function intersectAvailability(
  participantAvailabilityLists: TimeRange[][],
  durationMinutes: number,
): TimeRange[] {
  if (participantAvailabilityLists.length === 0) {
    return [];
  }

  const common = participantAvailabilityLists
    .map((list) => list.map(normalizeRange).sort(sortByStart))
    .reduce((current, next) => intersectRangeLists(current, next));

  return common.flatMap((range) => durationSlots(range, durationMinutes));
}

export function rankSlots(slots: TimeRange[], preferences: RankingPreferences): TimeRange[] {
  const earliestDate = slots.reduce<Date | null>(
    (earliest, slot) => (!earliest || slot.start < earliest ? slot.start : earliest),
    null,
  );

  return [...slots].sort((a, b) => {
    const scoreDelta = scoreSlot(a, preferences, earliestDate) - scoreSlot(b, preferences, earliestDate);
    return scoreDelta || a.start.getTime() - b.start.getTime();
  });
}

function scoreSlot(slot: TimeRange, preferences: RankingPreferences, earliestDate: Date | null): number {
  const dayPenalty = earliestDate
    ? Math.floor((slot.start.getTime() - earliestDate.getTime()) / 86_400_000) * 1000
    : 0;
  const minuteOfDay = minutesSinceLocalMidnight(slot.start, preferences.timezone);
  const firstThingPenalty = minuteOfDay < 10 * 60 ? 90 : 0;
  const lunchAdjacencyPenalty = minuteOfDay >= 11 * 60 + 45 && minuteOfDay < 13 * 60 + 15 ? 30 : 0;

  return dayPenalty + minuteOfDay + firstThingPenalty + lunchAdjacencyPenalty;
}

function durationSlots(range: TimeRange, durationMinutes: number): TimeRange[] {
  const slots: TimeRange[] = [];
  let start = new Date(range.start);
  const latestStart = addMinutes(range.end, -durationMinutes);

  while (start <= latestStart) {
    slots.push({
      start,
      end: addMinutes(start, durationMinutes),
    });
    start = addMinutes(start, SLOT_STEP_MINUTES);
  }

  return slots;
}

function intersectRangeLists(a: TimeRange[], b: TimeRange[]): TimeRange[] {
  const result: TimeRange[] = [];

  for (const left of a) {
    for (const right of b) {
      const start = maxDate([left.start, right.start]);
      const end = minDate([left.end, right.end]);
      if (end > start) {
        result.push({ start, end });
      }
    }
  }

  return mergeRanges(result);
}

function subtractRanges(base: TimeRange, blockers: TimeRange[]): TimeRange[] {
  let remaining = [base];

  for (const blocker of blockers.sort(sortByStart)) {
    remaining = remaining.flatMap((range) => subtractRange(range, blocker));
  }

  return remaining;
}

function subtractRange(range: TimeRange, blocker: TimeRange): TimeRange[] {
  const overlapStart = maxDate([range.start, blocker.start]);
  const overlapEnd = minDate([range.end, blocker.end]);

  if (overlapEnd <= overlapStart) {
    return [range];
  }

  return [
    { start: range.start, end: overlapStart },
    { start: overlapEnd, end: range.end },
  ].filter((candidate) => candidate.end > candidate.start);
}

function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  const sorted = ranges.map(normalizeRange).sort(sortByStart);
  const merged: TimeRange[] = [];

  for (const range of sorted) {
    const last = merged.at(-1);
    if (!last || range.start > last.end) {
      merged.push({ ...range });
    } else if (range.end > last.end) {
      last.end = range.end;
    }
  }

  return merged;
}

function clipRange(range: TimeRange, limits: TimeRange): TimeRange | null {
  const start = maxDate([range.start, limits.start]);
  const end = minDate([range.end, limits.end]);
  return end > start ? { start, end } : null;
}

function normalizeRange(range: TimeRange): TimeRange {
  return {
    start: new Date(range.start),
    end: new Date(range.end),
  };
}

function sortByStart(a: TimeRange, b: TimeRange): number {
  return a.start.getTime() - b.start.getTime();
}
