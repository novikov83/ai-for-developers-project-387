import { validationError } from "./errors.js";

export function readBody(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw validationError("Тело запроса должно быть объектом");
  }
  return body as Record<string, unknown>;
}

export function readRequiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw validationError(`Поле «${field}» обязательно`);
  }
  return value.trim();
}
