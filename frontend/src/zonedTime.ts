export const BROWSER_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const MOSCOW_TIME_ZONE = "Europe/Moscow";
export const MEETING_WINDOW_DAYS = 14;

export type DateKey = string;

const formatters = new Map<string, Intl.DateTimeFormat>();

function localParts(utcMs: number, timeZone: string): Record<string, number> {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(timeZone, formatter);
  }

  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(utcMs)) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  return values;
}

function offsetMs(utcMs: number, timeZone: string): number {
  const parts = localParts(utcMs, timeZone);
  const localAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return localAsUtc - Math.floor(utcMs / 1000) * 1000;
}

export function listTimeZones(): string[] {
  const zones = Intl.supportedValuesOf("timeZone");
  return zones.includes(BROWSER_TIME_ZONE) ? zones : [BROWSER_TIME_ZONE, ...zones];
}

export function dateKeyOf(year: number, month: number, day: number): DateKey {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

export function parseDateKey(key: DateKey) {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

export function dateKeyAt(utcMs: number, timeZone: string): DateKey {
  const parts = localParts(utcMs, timeZone);
  return dateKeyOf(parts.year, parts.month, parts.day);
}

export function addDays(key: DateKey, days: number): DateKey {
  const { year, month, day } = parseDateKey(key);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return dateKeyOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function zonedMidnight(key: DateKey, timeZone: string): number {
  const { year, month, day } = parseDateKey(key);
  const naive = Date.UTC(year, month - 1, day);
  const guess = naive - offsetMs(naive, timeZone);
  return naive - offsetMs(guess, timeZone);
}

export function isInMeetingWindow(key: DateKey, timeZone: string, nowMs: number): boolean {
  const today = dateKeyAt(nowMs, MOSCOW_TIME_ZONE);
  const windowStart = zonedMidnight(today, MOSCOW_TIME_ZONE);
  const windowEnd = zonedMidnight(addDays(today, MEETING_WINDOW_DAYS), MOSCOW_TIME_ZONE);
  const dayStart = zonedMidnight(key, timeZone);
  const dayEnd = zonedMidnight(addDays(key, 1), timeZone);
  return dayStart < windowEnd && dayEnd > windowStart;
}

export function formatTime(utcMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(utcMs);
}

export function formatDateTime(utcMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(utcMs);
}

export function formatDayTitle(key: DateKey): string {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export function formatMonthTitle(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
