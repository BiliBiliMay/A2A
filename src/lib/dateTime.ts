import { addDays, startOfWeek } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Australia/Perth";

export function localDateString(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd");
}

export function localTimeString(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "HH:mm");
}

export function zonedDateTime(date: string, time: string, timezone: string): Date {
  return fromZonedTime(`${date}T${time}:00`, timezone);
}

export function zonedEndOfDay(date: string, timezone: string): Date {
  return fromZonedTime(`${date}T23:59:59.999`, timezone);
}

export function addLocalDays(date: Date, days: number, timezone: string): Date {
  const localDate = toZonedTime(date, timezone);
  const shifted = addDays(localDate, days);
  return fromZonedTime(shifted, timezone);
}

export function startOfNextLocalWeek(now: Date, timezone: string): Date {
  const localNow = toZonedTime(now, timezone);
  const nextWeek = addDays(localNow, 7);
  const weekStart = startOfWeek(nextWeek, { weekStartsOn: 1 });
  return fromZonedTime(weekStart, timezone);
}

export function nextLocalWeekday(now: Date, weekday: number, timezone: string): Date {
  const localNow = toZonedTime(now, timezone);
  const current = localNow.getDay();
  const delta = (weekday - current + 7) % 7 || 7;
  const target = addDays(localNow, delta);
  return fromZonedTime(target, timezone);
}

export function localWeekday(date: Date, timezone: string): number {
  return toZonedTime(date, timezone).getDay();
}

export function sameLocalDate(a: Date, b: Date, timezone: string): boolean {
  return localDateString(a, timezone) === localDateString(b, timezone);
}

export function minutesSinceLocalMidnight(date: Date, timezone: string): number {
  const [hours, minutes] = localTimeString(date, timezone).split(":").map(Number);
  return hours * 60 + minutes;
}
