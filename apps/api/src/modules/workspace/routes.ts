import { z } from "zod";
import type { FastifyInstance, FastifyReply } from "fastify";
import { verifyAccessToken, AuthTokenError } from "../auth/token.js";
import { PrismaWorkspaceRepository } from "./repository.js";
import {
  WorkspaceAccessDeniedError,
  WorkspaceMemberNotFoundError,
  WorkspaceNameTakenError,
  WorkspaceService,
  WorkspaceUserNotFoundError,
} from "./service.js";

const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(100),
});

const addMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

const updateRoleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]),
});

const workspaceParamsSchema = z.object({
  workspaceId: z.string().min(5),
});

const memberParamsSchema = z.object({
  workspaceId: z.string().min(5),
  memberUserId: z.string().min(1),
});

const sendWorkspaceError = (reply: FastifyReply, error: unknown) => {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({ error: "INVALID_REQUEST", details: error.issues });
  }

  if (error instanceof AuthTokenError) {
    return reply.code(401).send({ error: "UNAUTHORIZED" });
  }

  if (error instanceof WorkspaceNameTakenError) {
    return reply.code(409).send({ error: "WORKSPACE_NAME_TAKEN" });
  }

  if (error instanceof WorkspaceAccessDeniedError) {
    return reply.code(403).send({ error: "FORBIDDEN" });
  }

  if (error instanceof WorkspaceUserNotFoundError || error instanceof WorkspaceMemberNotFoundError) {
    return reply.code(404).send({ error: "NOT_FOUND" });
  }

  return reply.code(500).send({ error: "INTERNAL_SERVER_ERROR" });
};

export const registerWorkspaceRoutes = (server: FastifyInstance, jwtSecret: string) => {
  const service = new WorkspaceService(new PrismaWorkspaceRepository());

  server.post("/workspaces", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const payload = createWorkspaceSchema.parse(request.body);
      const workspace = await service.createWorkspace({
        name: payload.name,
        ownerUserId: auth.userId,
      });

      return reply.code(201).send({ data: workspace });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });

  server.get("/workspaces", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const workspaces = await service.listWorkspaces({ userId: auth.userId });

      return reply.code(200).send({ data: workspaces });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });

  server.get("/workspaces/:workspaceId", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = workspaceParamsSchema.parse(request.params);
      const workspace = await service.getWorkspace({
        workspaceId: params.workspaceId,
        userId: auth.userId,
      });

      return reply.code(200).send({ data: workspace });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });

  server.get("/workspaces/:workspaceId/members", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = workspaceParamsSchema.parse(request.params);
      const members = await service.listMembers({
        workspaceId: params.workspaceId,
        userId: auth.userId,
      });

      return reply.code(200).send({ data: members });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });

  server.post("/workspaces/:workspaceId/members", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = workspaceParamsSchema.parse(request.params);
      const payload = addMemberSchema.parse(request.body);
      const member = await service.addMember({
        workspaceId: params.workspaceId,
        actorUserId: auth.userId,
        memberEmail: payload.email,
        role: payload.role,
      });

      return reply.code(201).send({ data: member });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });

  server.patch("/workspaces/:workspaceId/members/:memberUserId/role", async (request, reply) => {
    try {
      const auth = await verifyAccessToken(request.headers.authorization, jwtSecret);
      const params = memberParamsSchema.parse(request.params);
      const payload = updateRoleSchema.parse(request.body);
      const member = await service.updateRole({
        workspaceId: params.workspaceId,
        actorUserId: auth.userId,
        memberUserId: params.memberUserId,
        role: payload.role,
      });

      return reply.code(200).send({ data: member });
    } catch (error) {
      return sendWorkspaceError(reply, error);
    }
  });
};
