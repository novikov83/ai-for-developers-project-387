import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  app = buildApp({ logger: false });
});

afterEach(() => app.close());

describe("GET /owner/settings", () => {
  it("returns the default display name", async () => {
    const response = await app.inject({ method: "GET", url: "/owner/settings" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ displayName: "Владелец календаря" });
  });
});

describe("PUT /owner/settings", () => {
  it("updates the display name", async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/owner/settings",
      payload: { displayName: "Анна Смирнова" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ displayName: "Анна Смирнова" });

    const settings = await app.inject({ method: "GET", url: "/owner/settings" });
    expect(settings.json()).toEqual({ displayName: "Анна Смирнова" });
  });

  it.each([
    ["display name is empty", { displayName: "" }],
    ["display name is blank", { displayName: "   " }],
    ["display name is missing", {}],
  ])("rejects a payload when %s", async (_case, payload) => {
    const response = await app.inject({
      method: "PUT",
      url: "/owner/settings",
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: "VALIDATION_ERROR", message: expect.any(String) });

    const settings = await app.inject({ method: "GET", url: "/owner/settings" });
    expect(settings.json()).toEqual({ displayName: "Владелец календаря" });
  });
});

describe("GET /guest/owner", () => {
  it("returns the display name the guest sees", async () => {
    const response = await app.inject({ method: "GET", url: "/guest/owner" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ displayName: "Владелец календаря" });
  });

  it("reflects the display name set by the owner", async () => {
    await app.inject({
      method: "PUT",
      url: "/owner/settings",
      payload: { displayName: "Анна Смирнова" },
    });

    const response = await app.inject({ method: "GET", url: "/guest/owner" });

    expect(response.json()).toEqual({ displayName: "Анна Смирнова" });
  });
});
