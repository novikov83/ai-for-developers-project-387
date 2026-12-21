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

function book(typeId: string, start: string) {
  return app.inject({
    method: "POST",
    url: "/guest/meetings",
    payload: { typeId, start, name: "Анна Иванова", email: "anna@example.com" },
  });
}

function patchStandard() {
  return app.inject({
    method: "PATCH",
    url: "/owner/meeting-types/standard",
    payload: { name: "Большая встреча" },
  });
}

function deleteStandard() {
  return app.inject({ method: "DELETE", url: "/owner/meeting-types/standard" });
}

async function expectStandardUnchanged() {
  const list = await app.inject({ method: "GET", url: "/owner/meeting-types" });
  expect(list.json()).toContainEqual({
    id: "standard",
    name: "Стандартная встреча",
    description: "Обычный разговор на 30 минут",
    duration: 30,
  });
}

describe("owner meeting type locks with upcoming meetings", () => {
  beforeEach(async () => {
    await book("standard", "2026-12-15T06:00:00Z");
  });

  it("rejects PATCH with CONFLICT while the type has an upcoming meeting", async () => {
    const response = await patchStandard();

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
    await expectStandardUnchanged();
  });

  it("rejects DELETE with CONFLICT while the type has an upcoming meeting", async () => {
    const response = await deleteStandard();

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
    await expectStandardUnchanged();
  });

  it("blocks PATCH and DELETE while a meeting of the type is in progress", async () => {
    vi.setSystemTime(new Date("2026-12-15T06:15:00Z"));

    const patch = await patchStandard();
    const remove = await deleteStandard();

    expect(patch.statusCode).toBe(409);
    expect(remove.statusCode).toBe(409);
    expect(patch.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
    expect(remove.json()).toEqual({ code: "CONFLICT", message: expect.any(String) });
  });

  it("allows PATCH and DELETE once the meeting has ended", async () => {
    vi.setSystemTime(new Date("2026-12-15T06:30:00Z"));

    const patch = await patchStandard();
    expect(patch.statusCode).toBe(200);
    expect(patch.json()).toMatchObject({ id: "standard", name: "Большая встреча" });

    const remove = await deleteStandard();
    expect(remove.statusCode).toBe(204);
  });

  it("keeps the lock until the last upcoming meeting of the type has ended", async () => {
    await book("standard", "2026-12-15T07:00:00Z");

    vi.setSystemTime(new Date("2026-12-15T06:30:00Z"));
    expect((await patchStandard()).statusCode).toBe(409);
    expect((await deleteStandard()).statusCode).toBe(409);

    vi.setSystemTime(new Date("2026-12-15T07:30:00Z"));
    expect((await patchStandard()).statusCode).toBe(200);
    expect((await deleteStandard()).statusCode).toBe(204);
  });
});

describe("owner meeting type locks do not spread to other types", () => {
  it("allows changing and deleting a type that has no upcoming meetings", async () => {
    await book("standard", "2026-12-15T06:00:00Z");

    const patch = await app.inject({
      method: "PATCH",
      url: "/owner/meeting-types/short",
      payload: { name: "Быстрая встреча" },
    });
    const remove = await app.inject({ method: "DELETE", url: "/owner/meeting-types/short" });

    expect(patch.statusCode).toBe(200);
    expect(remove.statusCode).toBe(204);
  });
});
