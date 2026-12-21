import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  app = buildApp({ logger: false });
});

afterEach(() => app.close());

const validType = {
  name: "Интервью",
  description: "Разговор о проекте",
  duration: 20,
};

describe("GET /owner/meeting-types", () => {
  it("returns the default meeting types sorted by duration", async () => {
    const response = await app.inject({ method: "GET", url: "/owner/meeting-types" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: "short",
        name: "Короткая встреча",
        description: "Быстрый разговор на 15 минут",
        duration: 15,
      },
      {
        id: "standard",
        name: "Стандартная встреча",
        description: "Обычный разговор на 30 минут",
        duration: 30,
      },
    ]);
  });
});

describe("POST /owner/meeting-types", () => {
  it("creates a meeting type and returns it with status 201", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload: validType,
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ id: expect.any(String), ...validType });
  });

  it("lists the created type between existing ones by duration", async () => {
    await app.inject({ method: "POST", url: "/owner/meeting-types", payload: validType });

    const response = await app.inject({ method: "GET", url: "/owner/meeting-types" });

    expect(response.json().map((type: { duration: number }) => type.duration)).toEqual([
      15, 20, 30,
    ]);
  });

  it.each([
    ["duration is not an integer", { ...validType, duration: 20.5 }],
    ["duration is below 15", { ...validType, duration: 10 }],
    ["duration is above 480", { ...validType, duration: 481 }],
    ["duration is a string", { ...validType, duration: "20" }],
    ["name is blank", { ...validType, name: "   " }],
    ["description is missing", { name: "Интервью", duration: 20 }],
  ])("rejects a payload when %s", async (_case, payload) => {
    const response = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });
  });

  it("accepts the boundary durations 15 and 480", async () => {
    const shortType = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload: { ...validType, duration: 15 },
    });
    const longType = await app.inject({
      method: "POST",
      url: "/owner/meeting-types",
      payload: { ...validType, duration: 480 },
    });

    expect(shortType.statusCode).toBe(201);
    expect(longType.statusCode).toBe(201);
  });
});

describe("PATCH /owner/meeting-types/:id", () => {
  it("updates name, description and duration of an existing type", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/owner/meeting-types/standard",
      payload: { name: "Большая встреча", description: "Полный разговор", duration: 60 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: "standard",
      name: "Большая встреча",
      description: "Полный разговор",
      duration: 60,
    });

    const list = await app.inject({ method: "GET", url: "/owner/meeting-types" });
    expect(list.json()).toContainEqual(response.json());
  });

  it("returns 404 with NOT_FOUND for an unknown id", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/owner/meeting-types/unknown",
      payload: { name: "Новое имя" },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });

  it("rejects an invalid duration", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/owner/meeting-types/short",
      payload: { duration: 14 },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });
  });
});

describe("DELETE /owner/meeting-types/:id", () => {
  it("removes an existing type", async () => {
    const response = await app.inject({
      method: "DELETE",
      url: "/owner/meeting-types/short",
    });

    expect(response.statusCode).toBe(204);

    const list = await app.inject({ method: "GET", url: "/owner/meeting-types" });
    expect(list.json().map((type: { id: string }) => type.id)).toEqual(["standard"]);
  });

  it("returns 404 with NOT_FOUND for an unknown id", async () => {
    const response = await app.inject({
      method: "DELETE",
      url: "/owner/meeting-types/unknown",
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });
});
