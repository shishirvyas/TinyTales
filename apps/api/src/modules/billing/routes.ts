import { z } from "zod";
import type { FastifyInstance, FastifyReply } from "fastify";
import { AuthTokenError, verifyAccessToken } from "../auth/token.js";
import { PrismaBillingRepository } from "./repository.js";
import {
  BillingAccessDeniedError,
  BillingService,
  BillingWorkspaceNotFoundError,
} from "./service.js";

const paramsSchema = z.object({
  workspaceId: z.string().min(1),
});

const updatePlanSchema = z.object({
  planCode: z.enum(["FREE", "STARTER", "PRO"]),
});

const sendBillingError = (reply: FastifyReply, error: unknown) => {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({ error: "INVALID_REQUEST", details: error.issues });
  }

  if (error instanceof AuthTokenError) {
    return reply.code(401).send({ error: "UNAUTHORIZED" });
  }

  if (error instanceof BillingWorkspaceNotFoundError) {
    return reply.code(404).send({ error: "WORKSPACE_NOT_FOUND" });
  }

  if (error instanceof BillingAccessDeniedError) {
    return reply.code(403).send({ error: "FORBIDDEN" });
  }

  return reply.code(500).send({ error: "INTERNAL_SERVER_ERROR" });
};

export const registerBillingRoutes = (server: FastifyInstance, jwtSecret: string) => {
  const service = new BillingService(new PrismaBillingRepository());

  server.get("/billing/plans", async (_request, reply) => {
    try {
      return reply.code(200).send({ data: service.listPlans() });
    } catch (error) {
      return sendBillingError(reply, error);
    }
  });

  server.get("/workspaces/:workspaceId/billing/subscription", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = paramsSchema.parse(request.params);
      const subscription = await service.getWorkspaceSubscription({
        workspaceId: params.workspaceId,
        userId: auth.userId,
      });

      return reply.code(200).send({ data: subscription });
    } catch (error) {
      return sendBillingError(reply, error);
    }
  });

  server.put("/workspaces/:workspaceId/billing/subscription", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = paramsSchema.parse(request.params);
      const payload = updatePlanSchema.parse(request.body);
      const subscription = await service.updateWorkspacePlan({
        workspaceId: params.workspaceId,
        userId: auth.userId,
        planCode: payload.planCode,
      });

      return reply.code(200).send({ data: subscription });
    } catch (error) {
      return sendBillingError(reply, error);
    }
  });
};
