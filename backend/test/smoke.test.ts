import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

const app = buildApp({ logger: false });

afterAll(() => app.close());

describe("smoke: application startup", () => {
  it("starts the server and responds to /health over the network", async () => {
    await app.listen({ port: 0, host: "127.0.0.1" });
    const address = app.addresses()[0];
    if (typeof address !== "object") {
      throw new Error("server is not listening on a TCP port");
    }

    const response = await fetch(`http://127.0.0.1:${address.port}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
