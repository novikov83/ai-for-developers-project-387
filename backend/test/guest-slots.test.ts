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

function slotsUrl(params: { typeId?: string; from?: string; to?: string }) {
  return `/guest/slots?${new URLSearchParams(params as Record<string, string>).toString()}`;
}

describe("GET /guest/slots grid", () => {
  it("returns 15-minute slots from 08:00 to 19:45 Moscow time for a 15-minute type", async () => {
    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-16T00:00:00Z",
      }),
    });

    expect(response.statusCode).toBe(200);
    const slots = response.json<{ start: string; end: string; available: boolean }[]>();
    expect(slots).toHaveLength(48);
    expect(slots[0]).toEqual({
      start: "2026-12-15T05:00:00.000Z",
      end: "2026-12-15T05:15:00.000Z",
      available: true,
    });
    expect(slots[47]).toEqual({
      start: "2026-12-15T16:45:00.000Z",
      end: "2026-12-15T17:00:00.000Z",
      available: true,
    });
  });

  it("returns 30-minute slots that end no later than 20:00 Moscow time", async () => {
    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "standard",
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-16T00:00:00Z",
      }),
    });

    const slots = response.json<{ start: string; end: string }[]>();
    expect(slots).toHaveLength(47);
    expect(slots[0].start).toBe("2026-12-15T05:00:00.000Z");
    expect(slots[46]).toEqual({
      start: "2026-12-15T16:30:00.000Z",
      end: "2026-12-15T17:00:00.000Z",
      available: true,
    });
  });

  it("keeps a slot inside working hours for a 20-minute type", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload: { name: "Двадцать минут", description: "Проверка сетки", duration: 20 },
    });
    const typeId = created.json<{ id: string }>().id;

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId,
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-16T00:00:00Z",
      }),
    });

    const slots = response.json<{ start: string; end: string }[]>();
    expect(slots).toHaveLength(47);
    expect(slots[46]).toEqual({
      start: "2026-12-15T16:30:00.000Z",
      end: "2026-12-15T16:50:00.000Z",
      available: true,
    });
  });

  it("offers only starts that leave the whole slot inside working hours for a long type", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload: { name: "Полдня", description: "Проверка границ", duration: 480 },
    });
    const typeId = created.json<{ id: string }>().id;

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId,
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-16T00:00:00Z",
      }),
    });

    const slots = response.json<{ start: string; end: string }[]>();
    expect(slots.map((slot) => slot.start)).toEqual([
      "2026-12-15T05:00:00.000Z",
      "2026-12-15T05:15:00.000Z",
      "2026-12-15T05:30:00.000Z",
      "2026-12-15T05:45:00.000Z",
      "2026-12-15T06:00:00.000Z",
      "2026-12-15T06:15:00.000Z",
      "2026-12-15T06:30:00.000Z",
      "2026-12-15T06:45:00.000Z",
      "2026-12-15T07:00:00.000Z",
      "2026-12-15T07:15:00.000Z",
      "2026-12-15T07:30:00.000Z",
      "2026-12-15T07:45:00.000Z",
      "2026-12-15T08:00:00.000Z",
      "2026-12-15T08:15:00.000Z",
      "2026-12-15T08:30:00.000Z",
      "2026-12-15T08:45:00.000Z",
      "2026-12-15T09:00:00.000Z",
    ]);
    expect(slots.at(-1)?.end).toBe("2026-12-15T17:00:00.000Z");
  });
});

describe("GET /guest/slots meeting window", () => {
  it("counts the window from today in Moscow, not in UTC", async () => {
    vi.setSystemTime(new Date("2026-12-14T21:30:00Z"));

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-14T00:00:00Z",
        to: "2026-12-31T00:00:00Z",
      }),
    });

    const slots = response.json<{ start: string }[]>();
    expect(slots).toHaveLength(14 * 48);
    expect(slots[0].start).toBe("2026-12-15T05:00:00.000Z");
    expect(slots.at(-1)?.start).toBe("2026-12-28T16:45:00.000Z");
  });

  it("does not return the fifteenth day from today", async () => {
    vi.setSystemTime(new Date("2026-12-14T21:30:00Z"));

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-28T20:00:00Z",
        to: "2026-12-30T00:00:00Z",
      }),
    });

    expect(response.json()).toEqual([]);
  });

  it("moves the window at Moscow midnight, not at UTC midnight", async () => {
    const query = slotsUrl({
      typeId: "short",
      from: "2026-12-27T00:00:00Z",
      to: "2026-12-29T00:00:00Z",
    });

    vi.setSystemTime(new Date("2026-12-14T20:59:59Z"));
    const beforeMidnight = await app.inject({ method: "GET", url: query });
    expect(beforeMidnight.json<{ start: string }[]>().at(-1)?.start).toBe(
      "2026-12-27T16:45:00.000Z",
    );

    vi.setSystemTime(new Date("2026-12-14T21:00:00Z"));
    const afterMidnight = await app.inject({ method: "GET", url: query });
    expect(afterMidnight.json<{ start: string }[]>().at(-1)?.start).toBe(
      "2026-12-28T16:45:00.000Z",
    );
  });
});

describe("GET /guest/slots past slots", () => {
  it("does not return a slot that has already started and returns one that starts later", async () => {
    vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));

    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-15T11:00:00Z",
      }),
    });

    const slots = response.json<{ start: string }[]>();
    expect(slots[0].start).toBe("2026-12-15T10:15:00.000Z");
  });
});

describe("GET /guest/slots range", () => {
  it("includes starts from the from instant and excludes starts at the to instant", async () => {
    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "short",
        from: "2026-12-15T05:00:00Z",
        to: "2026-12-15T05:30:00Z",
      }),
    });

    expect(response.json()).toEqual([
      { start: "2026-12-15T05:00:00.000Z", end: "2026-12-15T05:15:00.000Z", available: true },
      { start: "2026-12-15T05:15:00.000Z", end: "2026-12-15T05:30:00.000Z", available: true },
    ]);
  });
});

describe("GET /guest/slots errors", () => {
  it("returns 404 NOT_FOUND for an unknown type", async () => {
    const response = await app.inject({
      method: "GET",
      url: slotsUrl({
        typeId: "missing",
        from: "2026-12-15T00:00:00Z",
        to: "2026-12-16T00:00:00Z",
      }),
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });

  it.each([
    ["from is missing", { typeId: "short", to: "2026-12-16T00:00:00Z" }],
    ["to is missing", { typeId: "short", from: "2026-12-15T00:00:00Z" }],
    ["from is not a date", { typeId: "short", from: "tomorrow", to: "2026-12-16T00:00:00Z" }],
    [
      "to is a date without time",
      { typeId: "short", from: "2026-12-15T00:00:00Z", to: "2026-12-16" },
    ],
    [
      "from has no UTC designator",
      { typeId: "short", from: "2026-12-15T08:00:00", to: "2026-12-16T00:00:00Z" },
    ],
    ["typeId is missing", { from: "2026-12-15T00:00:00Z", to: "2026-12-16T00:00:00Z" }],
  ])("returns 400 VALIDATION_ERROR when %s", async (_case, params) => {
    const response = await app.inject({ method: "GET", url: slotsUrl(params) });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });
  });
});
