import { existsSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

const frontendBuilt = existsSync(new URL("../../frontend/dist/index.html", import.meta.url));

const app = buildApp({ logger: false });

afterAll(() => app.close());

describe("GET /api/* prefix", () => {
  it("routes /api/health to the health handler", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("routes /api/guest/meeting-types to the guest handler", async () => {
    const response = await app.inject({ method: "GET", url: "/api/guest/meeting-types" });

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.json())).toBe(true);
  });

  it("keeps JSON 404 for an unknown API request", async () => {
    const response = await app.inject({ method: "GET", url: "/api/unknown" });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String) });
  });
});

describe.skipIf(!frontendBuilt)("frontend static files", () => {
  it("serves index.html for a browser navigation to an app page", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/owner",
      headers: { accept: "text/html" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.body).toContain('<div id="root">');
  });
});
