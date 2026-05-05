import { addDays } from "date-fns";
import {
  addLocalDays,
  DEFAULT_TIMEZONE,
  localDateString,
  nextLocalWeekday,
  startOfNextLocalWeek,
  zonedDateTime,
  zonedEndOfDay,
} from "./dateTime";

export type ParsedMeetingRequest = {
  title: string;
  participants: string[];
  durationMinutes: number | null;
  dateRangeStart: Date;
  dateRangeEnd: Date;
  timezone: string;
  confidence: number;
  missingFields: string[];
};

type ParseOptions = {
  now?: Date;
  timezone?: string;
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export async function parseMeetingPrompt(
  prompt: string,
  options: ParseOptions = {},
): Promise<ParsedMeetingRequest> {
  const fallback = parseMeetingPromptDeterministic(prompt, options);

  if (!process.env.OPENAI_API_KEY || fallback.confidence >= 0.85) {
    return fallback;
  }

  // TODO: Add an OpenAI-compatible structured extraction pass. The deterministic
  // parser is intentionally complete enough for local MVP/demo mode.
  return fallback;
}

export function parseMeetingPromptDeterministic(
  prompt: string,
  options: ParseOptions = {},
): ParsedMeetingRequest {
  const now = options.now ?? new Date();
  const timezone = options.timezone ?? DEFAULT_TIMEZONE;
  const normalized = prompt.trim();
  const lower = normalized.toLowerCase();
  const participants = uniqueEmails(normalized.match(EMAIL_RE) ?? []);
  const durationMinutes = parseDuration(lower, participants.length > 0);
  const { start, end } = parseDateRange(lower, now, timezone);
  const title = parseTitle(normalized);
  const missingFields: string[] = [];

  if (participants.length === 0) {
    missingFields.push("participants");
  }
  if (durationMinutes === null) {
    missingFields.push("durationMinutes");
  }
  if (!start || !end) {
    missingFields.push("dateRange");
  }

  let confidence = 0.25;
  if (participants.length > 0) confidence += 0.25;
  if (durationMinutes !== null) confidence += 0.2;
  if (start && end) confidence += 0.2;
  if (title !== "Meeting") confidence += 0.1;
  confidence = Math.max(0.1, Math.min(0.98, confidence - missingFields.length * 0.12));

  const fallbackStart = startOfNextLocalWeek(now, timezone);
  const fallbackStartDate = localDateString(fallbackStart, timezone);
  const fallbackEnd = zonedEndOfDay(localDateString(addDays(fallbackStart, 4), timezone), timezone);

  return {
    title,
    participants,
    durationMinutes,
    dateRangeStart: start ?? zonedDateTime(fallbackStartDate, "00:00", timezone),
    dateRangeEnd: end ?? fallbackEnd,
    timezone,
    confidence,
    missingFields,
  };
}

function uniqueEmails(emails: string[]): string[] {
  return Array.from(new Set(emails.map((email) => email.toLowerCase())));
}

function parseDuration(lower: string, hasParticipants: boolean): number | null {
  const minuteMatch = lower.match(/(\d{1,3})\s*(?:minutes?|mins?|min|m)\b/);
  if (minuteMatch) {
    return Number(minuteMatch[1]);
  }

  const hourMatch = lower.match(/(\d{1,2})\s*(?:hours?|hrs?|hr|h)\b/);
  if (hourMatch) {
    return Number(hourMatch[1]) * 60;
  }

  return hasParticipants ? 30 : null;
}

function parseDateRange(
  lower: string,
  now: Date,
  timezone: string,
): { start: Date | null; end: Date | null } {
  if (lower.includes("next week")) {
    const weekStart = startOfNextLocalWeek(now, timezone);
    const startDate = localDateString(weekStart, timezone);
    const endDate = localDateString(addDays(weekStart, 4), timezone);
    return {
      start: zonedDateTime(startDate, "00:00", timezone),
      end: zonedEndOfDay(endDate, timezone),
    };
  }

  if (lower.includes("tomorrow")) {
    const tomorrow = addLocalDays(now, 1, timezone);
    const date = localDateString(tomorrow, timezone);
    if (lower.includes("afternoon")) {
      return {
        start: zonedDateTime(date, "12:00", timezone),
        end: zonedDateTime(date, "17:00", timezone),
      };
    }
    return {
      start: zonedDateTime(date, "09:00", timezone),
      end: zonedDateTime(date, "17:00", timezone),
    };
  }

  for (const [name, weekday] of Object.entries(WEEKDAYS)) {
    if (lower.includes(`this ${name}`) || lower.includes(name)) {
      const target = nextLocalWeekday(now, weekday, timezone);
      const date = localDateString(target, timezone);
      return {
        start: zonedDateTime(date, "09:00", timezone),
        end: zonedDateTime(date, "17:00", timezone),
      };
    }
  }

  return { start: null, end: null };
}

function parseTitle(prompt: string): string {
  const aboutMatch = prompt.match(/\babout\s+(.+)$/i);
  if (!aboutMatch) {
    return "Meeting";
  }

  return aboutMatch[1]
    .replace(/[.!?]+$/, "")
    .trim()
    .replace(/\s+/g, " ") || "Meeting";
}
