import { validationError } from "./errors.js";

const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;

export function parseUtcInstant(value: unknown, field: string): number {
  const ms = typeof value === "string" && UTC_INSTANT.test(value) ? Date.parse(value) : NaN;
  if (Number.isNaN(ms)) {
    throw validationError(
      `Поле «${field}» должно быть датой и временем в UTC, например 2026-12-15T05:00:00Z`,
    );
  }
  return ms;
}
