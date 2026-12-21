import { validationError } from "./errors.js";
import { isBusy, type Meeting } from "./store.js";

export const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const MOSCOW_OFFSET_MS = 3 * 60 * MINUTE_MS;
const WORK_START_MINUTE = 8 * 60;
const WORK_END_MINUTE = 20 * 60;
const GRID_MINUTES = 15;
const MEETING_WINDOW_DAYS = 14;

export type Slot = {
  start: string;
  end: string;
  available: boolean;
};

type SlotsQuery = {
  duration: number;
  from: number;
  to: number;
  now: number;
  meetings: Meeting[];
};

type BookableStartQuery = {
  duration: number;
  start: number;
  now: number;
};

function moscowMidnight(ms: number): number {
  return Math.floor((ms + MOSCOW_OFFSET_MS) / DAY_MS) * DAY_MS - MOSCOW_OFFSET_MS;
}

export function assertBookableStart({ duration, start, now }: BookableStartQuery): void {
  const minuteOfDay = (start - moscowMidnight(start)) / MINUTE_MS;
  if (minuteOfDay % GRID_MINUTES !== 0) {
    throw validationError("Слот должен начинаться каждые 15 минут");
  }
  if (minuteOfDay < WORK_START_MINUTE || minuteOfDay + duration > WORK_END_MINUTE) {
    throw validationError("Слот должен целиком попадать в рабочие часы 08:00–20:00 по Москве");
  }
  const windowStart = moscowMidnight(now);
  if (start < windowStart || start >= windowStart + MEETING_WINDOW_DAYS * DAY_MS) {
    throw validationError("Запись возможна только на ближайшие 14 дней по Москве");
  }
  if (start <= now) {
    throw validationError("Слот уже начался");
  }
}

export function listSlots({ duration, from, to, now, meetings }: SlotsQuery): Slot[] {
  const windowStart = moscowMidnight(now);
  const slots: Slot[] = [];

  for (let day = 0; day < MEETING_WINDOW_DAYS; day++) {
    const dayStart = windowStart + day * DAY_MS;
    for (
      let minute = WORK_START_MINUTE;
      minute + duration <= WORK_END_MINUTE;
      minute += GRID_MINUTES
    ) {
      const startMs = dayStart + minute * MINUTE_MS;
      if (startMs <= now || startMs < from || startMs >= to) {
        continue;
      }
      const endMs = startMs + duration * MINUTE_MS;
      slots.push({
        start: new Date(startMs).toISOString(),
        end: new Date(endMs).toISOString(),
        available: !isBusy(meetings, startMs, endMs),
      });
    }
  }

  return slots;
}
