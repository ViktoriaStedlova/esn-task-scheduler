import { eachDayOfInterval, format, isWithinInterval, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** All event times are entered and displayed in this fixed zone, regardless of
 * where the app happens to be running (local dev vs. Vercel's UTC servers). */
export const EVENT_TZ = "Europe/Bratislava";

/** e.g. "Sat 14 Mar, 06:00–07:00" */
export function formatTaskRange(startIso: string, endIso: string): string {
  const day = formatInTimeZone(startIso, EVENT_TZ, "EEE d MMM");
  const startTime = formatInTimeZone(startIso, EVENT_TZ, "HH:mm");
  const endTime = formatInTimeZone(endIso, EVENT_TZ, "HH:mm");
  return `${day}, ${startTime}–${endTime}`;
}

export function formatDayLabel(iso: string): string {
  return formatInTimeZone(iso, EVENT_TZ, "EEE d MMM");
}

export function formatTime(iso: string): string {
  return formatInTimeZone(iso, EVENT_TZ, "HH:mm");
}

export function isNowWithin(startIso: string, endIso: string): boolean {
  const now = new Date();
  return isWithinInterval(now, { start: new Date(startIso), end: new Date(endIso) });
}

export function isToday(iso: string): boolean {
  return formatInTimeZone(iso, EVENT_TZ, "yyyy-MM-dd") === formatInTimeZone(new Date(), EVENT_TZ, "yyyy-MM-dd");
}

export function tasksOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);
}

/** Every calendar day (as "yyyy-MM-dd" + a display label) an event spans, inclusive. */
export function getEventDays(startDate: string, endDate: string): { value: string; label: string }[] {
  return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((d) => ({
    value: format(d, "yyyy-MM-dd"),
    label: format(d, "EEE d MMM"),
  }));
}

/** Combines a day ("yyyy-MM-dd") and a time ("HH:mm"), interpreted in the
 * event's fixed timezone, into a UTC ISO instant. */
export function combineDayAndTime(day: string, time: string): string {
  return fromZonedTime(`${day}T${time}:00`, EVENT_TZ).toISOString();
}
