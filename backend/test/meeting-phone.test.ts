import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { createStore, listUpcomingMeetings, type Meeting } from "../src/store.js";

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
  return app.inject({
    method: "POST",
    url: "/guest/meetings",
    payload: { ...validMeeting, ...payload },
  });
}

function listMeetings() {
  return app.inject({ method: "GET", url: "/owner/meetings" });
}

describe("телефон гостя: нормализация", () => {
  it.each([
    ["пробелы, скобки и дефисы", "+7 (999) 123-45-67"],
    ["точки", "+7.999.123.45.67"],
    ["уже нормализованный номер", "+79991234567"],
    ["пробелы вокруг номера", "  +7 999 123 45 67  "],
  ])("normalizes a phone with %s to +79991234567", async (_case, phone) => {
    const created = await book({ phone });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ phone: string }>().phone).toBe("+79991234567");
    const list = await listMeetings();
    expect(list.json<{ phone: string }[]>()[0]?.phone).toBe("+79991234567");
  });

  it.each([
    ["omitted", undefined],
    ["null", null],
    ["empty string", ""],
    ["only spaces", "   "],
  ])("stores null when the phone is %s", async (_case, phone) => {
    const created = await book({ phone });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ phone: null }>().phone).toBeNull();
    const list = await listMeetings();
    expect(list.json<{ phone: null }[]>()[0]?.phone).toBeNull();
  });

  it("accepts a phone of exactly 7 digits", async () => {
    const created = await book({ phone: "+1234567" });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ phone: string }>().phone).toBe("+1234567");
  });

  it("accepts a phone of exactly 15 digits", async () => {
    const created = await book({ phone: "+123456789012345" });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ phone: string }>().phone).toBe("+123456789012345");
  });
});

describe("телефон гостя: ошибки валидации", () => {
  it.each([
    ["without a plus sign", "79991234567"],
    ["with letters", "+7 999 CALL-ME"],
    ["with 6 digits", "+123456"],
    ["with 16 digits", "+1234567890123456"],
    ["with only a plus sign", "+"],
    ["with a non-string value", 79991234567],
  ])("returns 400 mentioning phone when the phone is %s", async (_case, phone) => {
    const response = await book({ phone });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      code: "VALIDATION_ERROR",
      message: expect.stringContaining("phone"),
    });
    expect((await listMeetings()).json()).toEqual([]);
  });
});

describe("телефон гостя: независимость от темы и ответ", () => {
  it("returns phone in the booking response without a topic", async () => {
    const created = await book({ phone: "+7 (999) 123-45-67" });

    expect(created.json()).toEqual(expect.objectContaining({ phone: "+79991234567" }));
  });

  it("books without a phone exactly as before", async () => {
    const created = await book({ topic: "Обсудить контракт" });

    expect(created.statusCode).toBe(201);
    expect(created.json()).toEqual(
      expect.objectContaining({ phone: null, topic: "Обсудить контракт" }),
    );
  });

  it("keeps the topic when a phone is provided", async () => {
    const created = await book({ phone: "+79991234567", topic: "Обсудить контракт" });

    expect(created.json()).toEqual(
      expect.objectContaining({ phone: "+79991234567", topic: "Обсудить контракт" }),
    );
  });

  it("does not let the phone affect slot conflicts", async () => {
    await book({ phone: "+79991234567" });

    const response = await book({ phone: "+79990000000" });

    expect(response.statusCode).toBe(409);
  });
});

describe("телефон гостя: встреча без поля phone в данных", () => {
  it("lists a legacy meeting without phone with phone null", () => {
    const store = createStore();
    const legacy = {
      id: "legacy",
      typeId: "short",
      start: Date.parse("2026-12-15T05:00:00Z"),
      end: Date.parse("2026-12-15T05:15:00Z"),
      guestName: "Старый Гость",
      guestEmail: "old@example.com",
      topic: null,
    } as unknown as Meeting;
    store.meetings.push(legacy);

    const [listed] = listUpcomingMeetings(store, Date.parse("2026-12-14T12:00:00Z"));

    expect(listed).toBeDefined();
    expect(listed).toHaveProperty("phone", null);
  });
});
