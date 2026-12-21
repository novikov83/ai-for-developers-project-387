import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  app = buildApp({ logger: false });
});

afterEach(() => app.close());

describe("GET /guest/meeting-types", () => {
  it("returns the default meeting types sorted by duration", async () => {
    const response = await app.inject({ method: "GET", url: "/guest/meeting-types" });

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

describe("GET /meeting-types", () => {
  it("is removed in favour of /guest/meeting-types", async () => {
    const response = await app.inject({ method: "GET", url: "/meeting-types" });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });
});
