import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyServerOptions } from "fastify";
import { ApiError } from "./errors.js";
import { healthRoutes } from "./routes/health.js";
import { guestRoutes } from "./routes/guest.js";
import { ownerRoutes } from "./routes/owner.js";
import { createStore } from "./store.js";

const frontendDist = join(dirname(fileURLToPath(import.meta.url)), "../../frontend/dist");

export function buildApp(options: FastifyServerOptions = {}) {
  const app = Fastify({
    logger: true,
    rewriteUrl: (req) => (req.url ?? "/").replace(/^\/api(?=\/|\?|$)/, "") || "/",
    ...options,
  });
  const store = createStore();
  const serveFrontend = existsSync(join(frontendDist, "index.html"));

  if (serveFrontend) {
    app.register(fastifyStatic, { root: frontendDist, prefix: "/" });
  }

  app.setErrorHandler((error: FastifyError | ApiError, _request, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send({ code: error.code, message: error.message });
    }
    if (error.statusCode !== undefined && error.statusCode < 500) {
      return reply
        .code(error.statusCode)
        .send({ code: "VALIDATION_ERROR", message: "Некорректный запрос" });
    }
    return reply.code(500).send({ code: "INTERNAL_ERROR", message: "Внутренняя ошибка сервера" });
  });

  app.setNotFoundHandler((request, reply) => {
    if (
      serveFrontend &&
      request.method === "GET" &&
      request.headers.accept?.includes("text/html")
    ) {
      return reply.type("text/html").sendFile("index.html");
    }
    return reply.code(404).send({ code: "NOT_FOUND", message: "Маршрут не найден" });
  });

  app.register(healthRoutes);
  app.register(ownerRoutes, { store });
  app.register(guestRoutes, { store });

  return app;
}
