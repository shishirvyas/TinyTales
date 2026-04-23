import Fastify from "fastify";
import fastifyRateLimit from "@fastify/rate-limit";
import fastifySensible from "@fastify/sensible";
import { z } from "zod";
import { createHealthcheckResult } from "@storyspark/core";
import { registerAuthRoutes } from "./modules/auth/routes.js";
import { registerBillingRoutes } from "./modules/billing/routes.js";
import { registerWorkspaceRoutes } from "./modules/workspace/routes.js";

const portSchema = z.coerce.number().int().min(1024).max(65535).default(4000);
const jwtSecretSchema = z.string().min(32);
const googleClientIdSchema = z.string().min(10).optional();

const buildServer = () => {
  const server = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
    },
  });

  server.register(fastifySensible);
  server.register(fastifyRateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });

  server.get("/health", () => {
    return createHealthcheckResult("api", "ok");
  });

  const jwtSecret = jwtSecretSchema.parse(
    process.env.JWT_SECRET ?? "local-dev-secret-change-me-please-1234",
  );
  const googleClientId = googleClientIdSchema.parse(process.env.GOOGLE_OAUTH_CLIENT_ID);
  registerAuthRoutes(server, jwtSecret, googleClientId);
  registerWorkspaceRoutes(server, jwtSecret);
  registerBillingRoutes(server, jwtSecret);

  return server;
};

const start = async () => {
  const port = portSchema.parse(process.env.PORT ?? "4000");
  const server = buildServer();

  try {
    await server.listen({ port, host: "0.0.0.0" });
    server.log.info({ port }, "api server started");
  } catch (error) {
    server.log.error({ error }, "api startup failed");
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== "test") {
  void start();
}

export { buildServer };
