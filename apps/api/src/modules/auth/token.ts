import { jwtVerify } from "jose";

const textEncoder = new TextEncoder();

export interface AuthTokenPayload {
  userId: string;
  email: string;
}

export class AuthTokenError extends Error {}

export const verifyAccessToken = async (
  authorizationHeader: string | undefined,
  jwtSecret: string,
): Promise<AuthTokenPayload> => {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    throw new AuthTokenError("missing bearer token");
  }

  const token = authorizationHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AuthTokenError("missing bearer token");
  }

  try {
    const verification = await jwtVerify(token, textEncoder.encode(jwtSecret), {
      algorithms: ["HS256"],
    });

    const subject = verification.payload.sub;
    const email = verification.payload.email;

    if (!subject || typeof email !== "string") {
      throw new AuthTokenError("invalid token payload");
    }

    return {
      userId: subject,
      email,
    };
  } catch {
    throw new AuthTokenError("invalid token");
  }
};
