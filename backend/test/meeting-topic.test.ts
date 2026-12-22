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
  return app.inject({
    method: "POST",
    url: "/guest/meetings",
    payload: { ...validMeeting, ...payload },
  });
}

function listMeetings() {
  return app.inject({ method: "GET", url: "/owner/meetings" });
}

describe("тема встречи: создание и список", () => {
  it("returns the topic in the booking response and in the owner's upcoming list", async () => {
    const created = await book({ topic: "Обсудить контракт" });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ topic: string }>().topic).toBe("Обсудить контракт");

    const list = await listMeetings();
    expect(list.json<{ topic: string }[]>()[0]?.topic).toBe("Обсудить контракт");
  });

  it("stores null when the topic is omitted", async () => {
    const created = await book({});

    expect(created.json<{ topic: null }>().topic).toBeNull();
    const list = await listMeetings();
    expect(list.json<{ topic: null }[]>()[0]?.topic).toBeNull();
  });

  it("stores null when the topic is null", async () => {
    const created = await book({ topic: null });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ topic: null }>().topic).toBeNull();
  });

  it("trims surrounding whitespace from the topic", async () => {
    const created = await book({ topic: "  Обсудить бюджет  " });

    expect(created.json<{ topic: string }>().topic).toBe("Обсудить бюджет");
  });

  it("stores null when the topic consists only of whitespace", async () => {
    const created = await book({ topic: "   " });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ topic: null }>().topic).toBeNull();
  });

  it("accepts a topic of exactly 100 characters", async () => {
    const topic = "я".repeat(100);

    const created = await book({ topic });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ topic: string }>().topic).toBe(topic);
  });

  it("counts the length after trimming", async () => {
    const topic = `  ${"a".repeat(100)}  `;

    const created = await book({ topic });

    expect(created.statusCode).toBe(201);
    expect(created.json<{ topic: string }>().topic).toBe("a".repeat(100));
  });

  it("rejects a topic longer than 100 characters with 400 and the field name", async () => {
    const response = await book({ topic: "a".repeat(101) });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ code: string; message: string }>()).toEqual({
      code: "VALIDATION_ERROR",
      message: expect.stringContaining("topic"),
    });
    expect((await listMeetings()).json()).toEqual([]);
  });

  it("rejects a topic that is not a string", async () => {
    const response = await book({ topic: 42 });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ message: string }>().message).toContain("topic");
  });

  it("returns the topic as plain text without HTML processing", async () => {
    const topic = "<b>Важно</b> & <script>";

    const created = await book({ topic });

    expect(created.json<{ topic: string }>().topic).toBe(topic);
  });

  it("does not let the topic affect slot conflicts", async () => {
    await book({ topic: "Первая тема" });

    const response = await book({ topic: "Другая тема" });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
  });
});
