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

function book(payload: Record<string, unknown>) {
  return app.inject({
    method: "POST",
    url: "/guest/meetings",
    payload: { name: "Анна Иванова", email: "anna@example.com", ...payload },
  });
}

function listMeetings() {
  return app.inject({ method: "GET", url: "/owner/meetings" });
}

describe("GET /owner/meetings", () => {
  it("returns an empty list when there are no upcoming meetings", async () => {
    const response = await listMeetings();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it("returns the meeting fields in UTC with the type name and guest contacts", async () => {
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z", name: "Анна Иванова" });

    const response = await listMeetings();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: expect.any(String),
        start: "2026-12-15T05:00:00.000Z",
        end: "2026-12-15T05:15:00.000Z",
        typeId: "short",
        typeName: "Короткая встреча",
        guestName: "Анна Иванова",
        guestEmail: "anna@example.com",
        topic: null,
        phone: null,
      },
    ]);
  });

  it("returns the normalized guest phone in each upcoming meeting", async () => {
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z", phone: "+7 (999) 123-45-67" });
    await book({ typeId: "short", start: "2026-12-15T07:00:00Z", name: "Без телефона" });

    const response = await listMeetings();

    expect(response.statusCode).toBe(200);
    expect(response.json<{ phone: string | null }[]>().map((meeting) => meeting.phone)).toEqual([
      "+79991234567",
      null,
    ]);
  });

  it("sorts meetings of all types by start time ascending", async () => {
    await book({ typeId: "standard", start: "2026-12-15T07:00:00Z" });
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z" });
    await book({ typeId: "standard", start: "2026-12-15T05:30:00Z" });

    const response = await listMeetings();

    expect(response.json<{ start: string }[]>().map((meeting) => meeting.start)).toEqual([
      "2026-12-15T05:00:00.000Z",
      "2026-12-15T05:30:00.000Z",
      "2026-12-15T07:00:00.000Z",
    ]);
  });

  it("does not return a meeting that has already ended", async () => {
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z" });
    vi.setSystemTime(new Date("2026-12-15T05:20:00Z"));

    const response = await listMeetings();

    expect(response.json()).toEqual([]);
  });

  it("does not return a meeting whose end is exactly the current moment", async () => {
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z" });
    vi.setSystemTime(new Date("2026-12-15T05:15:00Z"));

    const response = await listMeetings();

    expect(response.json()).toEqual([]);
  });

  it("returns a meeting that is in progress right now", async () => {
    await book({ typeId: "standard", start: "2026-12-15T05:00:00Z" });
    vi.setSystemTime(new Date("2026-12-15T05:10:00Z"));

    const response = await listMeetings();

    expect(response.json<{ start: string }[]>().map((meeting) => meeting.start)).toEqual([
      "2026-12-15T05:00:00.000Z",
    ]);
  });

  it("keeps only upcoming meetings when past and future ones are mixed", async () => {
    await book({ typeId: "short", start: "2026-12-15T05:00:00Z", name: "Прошедшая" });
    await book({ typeId: "short", start: "2026-12-15T07:00:00Z", name: "Будущая" });
    vi.setSystemTime(new Date("2026-12-15T05:30:00Z"));

    const response = await listMeetings();

    expect(response.json<{ guestName: string }[]>().map((meeting) => meeting.guestName)).toEqual([
      "Будущая",
    ]);
  });
});
