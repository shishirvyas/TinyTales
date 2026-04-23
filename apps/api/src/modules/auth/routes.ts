import { z } from "zod";
import type { FastifyInstance, FastifyReply } from "fastify";
import {
  AuthService,
  DuplicateEmailError,
  InvalidCredentialsError,
  InvalidSessionError,
  InvalidSocialTokenError,
  SocialLoginNotConfiguredError,
} from "./service.js";
import { PrismaAuthRepository } from "./repository.js";

const authPayloadSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(100),
});

const socialGooglePayloadSchema = z.object({
  idToken: z.string().min(20),
});

const sessionPayloadSchema = z.object({
  refreshToken: z.string().min(20),
});

const sendAuthError = (reply: FastifyReply, error: unknown) => {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({ error: "INVALID_REQUEST", details: error.issues });
  }

  if (error instanceof DuplicateEmailError) {
    return reply.code(409).send({ error: "EMAIL_ALREADY_EXISTS" });
  }

  if (error instanceof InvalidCredentialsError) {
    return reply.code(401).send({ error: "INVALID_CREDENTIALS" });
  }

  if (error instanceof InvalidSessionError) {
    return reply.code(401).send({ error: "INVALID_SESSION" });
  }

  if (error instanceof InvalidSocialTokenError) {
    return reply.code(401).send({ error: "INVALID_SOCIAL_TOKEN" });
  }

  if (error instanceof SocialLoginNotConfiguredError) {
    return reply.code(503).send({ error: "SOCIAL_LOGIN_NOT_CONFIGURED" });
  }

  return reply.code(500).send({ error: "INTERNAL_SERVER_ERROR" });
};

export const registerAuthRoutes = (
  server: FastifyInstance,
  jwtSecret: string,
  googleClientId?: string,
) => {
  const service = new AuthService(new PrismaAuthRepository(), jwtSecret);

  server.post("/auth/signup", async (request, reply) => {
    try {
      const payload = authPayloadSchema.parse(request.body);
      const result = await service.signup(payload);

      return reply.code(201).send({ data: result });
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });

  server.post("/auth/login", async (request, reply) => {
    try {
      const payload = authPayloadSchema.parse(request.body);
      const result = await service.login(payload);

      return reply.code(200).send({ data: result });
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });

  server.post("/auth/social/google", async (request, reply) => {
    try {
      const payload = socialGooglePayloadSchema.parse(request.body);
      const result = await service.loginWithGoogle(
        googleClientId
          ? {
              idToken: payload.idToken,
              clientId: googleClientId,
            }
          : {
              idToken: payload.idToken,
            },
      );

      return reply.code(200).send({ data: result });
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });

  server.post("/auth/session/refresh", async (request, reply) => {
    try {
      const payload = sessionPayloadSchema.parse(request.body);
      const result = await service.refreshSession({
        refreshToken: payload.refreshToken,
      });

      return reply.code(200).send({ data: result });
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });

  server.post("/auth/session/logout", async (request, reply) => {
    try {
      const payload = sessionPayloadSchema.parse(request.body);
      const result = await service.logoutSession({
        refreshToken: payload.refreshToken,
      });

      return reply.code(200).send({ data: result });
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });
};
