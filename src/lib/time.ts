import { format, isSameDay, isWithinInterval } from "date-fns";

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
