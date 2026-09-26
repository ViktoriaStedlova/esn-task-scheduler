import { eachDayOfInterval, format, isSameDay, isWithinInterval, parseISO } from "date-fns";

/** e.g. "Sat 14 Mar, 06:00–07:00" */
export function formatTaskRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const day = format(start, "EEE d MMM");
  const startTime = format(start, "HH:mm");
  const endTime = format(end, "HH:mm");
  return `${day}, ${startTime}–${endTime}`;
}

export function formatDayLabel(iso: string): string {
  return format(new Date(iso), "EEE d MMM");
}

export function formatTime(iso: string): string {
  return format(new Date(iso), "HH:mm");
}

export function isNowWithin(startIso: string, endIso: string): boolean {
  const now = new Date();
  return isWithinInterval(now, { start: new Date(startIso), end: new Date(endIso) });
}

export function isToday(iso: string): boolean {
  return isSameDay(new Date(iso), new Date());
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

/** Combines a day ("yyyy-MM-dd") and a time ("HH:mm") into an ISO instant. */
export function combineDayAndTime(day: string, time: string): string {
  return new Date(`${day}T${time}:00`).toISOString();
}
