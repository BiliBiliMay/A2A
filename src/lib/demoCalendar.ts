import { addDays } from "date-fns";
import { localDateString, localWeekday, zonedDateTime } from "./dateTime";
import type { TimeRange } from "./scheduling";

export const DEMO_USERS = [
  { email: "hunter@example.com", name: "Hunter", timezone: "Australia/Perth" },
  { email: "alice@example.com", name: "Alice", timezone: "Australia/Perth" },
  { email: "ben@example.com", name: "Ben", timezone: "Australia/Perth" },
] as const;

const DEMO_BUSY_BY_EMAIL: Record<string, Array<{ weekday: number; start: string; end: string }>> = {
  "hunter@example.com": [{ weekday: 2, start: "09:00", end: "10:00" }],
  "alice@example.com": [{ weekday: 2, start: "11:00", end: "12:00" }],
  "ben@example.com": [{ weekday: 2, start: "15:00", end: "16:00" }],
};

export function isDemoUserEmail(email: string): boolean {
  return DEMO_USERS.some((user) => user.email === email.toLowerCase());
}

export function getDemoBusyBlocks(
  email: string,
  dateRange: TimeRange,
  timezone: string,
): TimeRange[] {
  const rules = DEMO_BUSY_BY_EMAIL[email.toLowerCase()] ?? [];
  const blocks: TimeRange[] = [];
  let cursor = new Date(dateRange.start);

  while (cursor <= dateRange.end) {
    const localDate = localDateString(cursor, timezone);
    const localMidnight = zonedDateTime(localDate, "00:00", timezone);

    for (const rule of rules) {
      if (localWeekday(localMidnight, timezone) === rule.weekday) {
        blocks.push({
          start: zonedDateTime(localDate, rule.start, timezone),
          end: zonedDateTime(localDate, rule.end, timezone),
        });
      }
    }

    cursor = addDays(cursor, 1);
  }

  return blocks;
}
