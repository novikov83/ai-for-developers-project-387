import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";

let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
  app = buildApp({ logger: false });
});

afterEach(async () => {
  await app.close();
  vi.useRealTimers();
});

const validMeeting = {
  typeId: "short",
  start: "2026-12-15T05:00:00Z",
  name: "Анна Иванова",
  email: "anna@example.com",
};

function book(payload: Record<string, unknown>) {
  return app.inject({ method: "POST", url: "/guest/meetings", payload });
}

function slotsUrl(params: Record<string, string>) {
  return `/guest/slots?${new URLSearchParams(params).toString()}`;
}

describe("POST /guest/meetings success", () => {
  it("creates a meeting and returns 201 with the meeting details", async () => {
    const response = await book(validMeeting);

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(String),
      start: "2026-12-15T05:00:00.000Z",
      end: "2026-12-15T05:15:00.000Z",
      typeName: "Короткая встреча",
      duration: 15,
      ownerDisplayName: "Владелец календаря",
      guestName: "Анна Иванова",
      guestEmail: "anna@example.com",
      topic: null,
      phone: null,
    });
  });

  it("trims the guest name", async () => {
    const response = await book({ ...validMeeting, name: "  Анна  " });

    expect(response.statusCode).toBe(201);
    expect(response.json<{ guestName: string }>().guestName).toBe("Анна");
  });

  it("marks the booked slot and overlapping slots of other types as busy", async () => {
    await book({ ...validMeeting, typeId: "standard" });

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-15T05:00:00Z",
        to: "2026-12-15T05:45:00Z",
      }),
    });

    expect(response.json()).toEqual([
      { start: "2026-12-15T05:00:00.000Z", end: "2026-12-15T05:15:00.000Z", available: false },
      { start: "2026-12-15T05:15:00.000Z", end: "2026-12-15T05:30:00.000Z", available: false },
      { start: "2026-12-15T05:30:00.000Z", end: "2026-12-15T05:45:00.000Z", available: true },
    ]);
  });
});

describe("POST /guest/meetings validation", () => {
  it.each([
    ["name is blank", { name: "   " }],
    ["name is missing", { name: undefined }],
    ["email is missing", { email: undefined }],
    ["email has no domain", { email: "anna@example" }],
    ["email has spaces", { email: "anna @example.com" }],
    ["start has no UTC designator", { start: "2026-12-15T05:00:00" }],
    ["start is not on the 15-minute grid", { start: "2026-12-15T05:05:00Z" }],
    ["start is before working hours", { start: "2026-12-15T04:45:00Z" }],
    ["slot ends after working hours", { start: "2026-12-15T16:50:00Z" }],
    ["start is after the meeting window", { start: "2026-12-28T06:00:00Z" }],
    ["slot has already started", { start: "2026-12-14T11:45:00Z" }],
    ["typeId is missing", { typeId: undefined }],
  ])("returns 400 VALIDATION_ERROR when %s", async (_case, overrides) => {
    const response = await book({ ...validMeeting, ...overrides });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });
  });

  it("accepts the last day of the meeting window in Moscow", async () => {
    const response = await book({ ...validMeeting, start: "2026-12-27T06:00:00Z" });

    expect(response.statusCode).toBe(201);
  });

  it("rejects a slot that starts exactly now", async () => {
    vi.setSystemTime(new Date("2026-12-15T05:00:00Z"));

    const response = await book(validMeeting);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });
  });
});

describe("POST /guest/meetings unknown type", () => {
  it("returns 404 NOT_FOUND for an unknown typeId", async () => {
    const response = await book({ ...validMeeting, typeId: "missing" });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });
});

describe("POST /guest/meetings conflicts", () => {
  it("returns 409 CONFLICT when the same slot is already booked", async () => {
    await book(validMeeting);

    const response = await book({ ...validMeeting, name: "Борис", email: "boris@example.com" });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
  });

  it("returns 409 CONFLICT when a meeting of another type overlaps the slot", async () => {
    await book({ ...validMeeting, typeId: "standard" });

    const response = await book({ ...validMeeting, start: "2026-12-15T05:15:00Z" });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
  });

  it("lets a slot that starts right after a meeting ends be booked", async () => {
    await book({ ...validMeeting, typeId: "standard" });

    const response = await book({ ...validMeeting, start: "2026-12-15T05:30:00Z" });

    expect(response.statusCode).toBe(201);
  });

  it("accepts exactly one of two parallel requests for the same slot", async () => {
    const [first, second] = await Promise.all([
      book(validMeeting),
      book({ ...validMeeting, name: "Борис", email: "boris@example.com" }),
    ]);

    expect([first.statusCode, second.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
    const conflict = first.statusCode === 409 ? first : second;
    expect(conflict.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
  });
});
