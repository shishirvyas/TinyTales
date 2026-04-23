import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import type { AuthRepository } from "./types.js";

const textEncoder = new TextEncoder();
const googleJwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const googleIssuers = ["https://accounts.google.com", "accounts.google.com"];

interface GoogleTokenClaims {
  sub?: string;
  email?: string;
  email_verified?: boolean;
}

export interface SocialTokenVerifier {
  verifyGoogleIdToken(idToken: string, audience: string): Promise<GoogleTokenClaims>;
}

class JoseSocialTokenVerifier implements SocialTokenVerifier {
  async verifyGoogleIdToken(idToken: string, audience: string): Promise<GoogleTokenClaims> {
    const verification = await jwtVerify(idToken, googleJwks, {
      issuer: googleIssuers,
      audience,
    });

    return verification.payload as GoogleTokenClaims;
  }
}

export class DuplicateEmailError extends Error {}
export class InvalidCredentialsError extends Error {}
export class InvalidSocialTokenError extends Error {}
export class SocialLoginNotConfiguredError extends Error {}
export class InvalidSessionError extends Error {}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwtSecret: string,
    private readonly socialTokenVerifier: SocialTokenVerifier = new JoseSocialTokenVerifier(),
  ) {}

  async signup(input: { email: string; password: string }) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.repository.findByEmail(normalizedEmail);

    if (existing) {
      throw new DuplicateEmailError("email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await this.repository.create({
      email: normalizedEmail,
      passwordHash,
    });

    return this.buildAuthResponse({ userId: user.id, email: user.email });
  }

  async login(input: { email: string; password: string }) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.repository.findByEmail(normalizedEmail);

    if (!user) {
      throw new InvalidCredentialsError("invalid credentials");
    }

    if (!user.passwordHash) {
      throw new InvalidCredentialsError("invalid credentials");
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new InvalidCredentialsError("invalid credentials");
    }

    return this.buildAuthResponse({ userId: user.id, email: user.email });
  }

  async loginWithGoogle(input: { idToken: string; clientId?: string }) {
    if (!input.clientId) {
      throw new SocialLoginNotConfiguredError("google oauth client id is missing");
    }

    const claims = await this.socialTokenVerifier.verifyGoogleIdToken(input.idToken, input.clientId);
    const providerAccountId = claims.sub;
    const email = claims.email?.trim().toLowerCase();

    if (!providerAccountId || !email || claims.email_verified !== true) {
      throw new InvalidSocialTokenError("invalid google token claims");
    }

    const provider = "google";
    const existingBySocial = await this.repository.findBySocialAccount(provider, providerAccountId);

    if (existingBySocial) {
      return this.buildAuthResponse({
        userId: existingBySocial.id,
        email: existingBySocial.email,
      });
    }

    const existingByEmail = await this.repository.findByEmail(email);
    if (existingByEmail) {
      await this.repository.linkSocialAccount(existingByEmail.id, provider, providerAccountId);

      return this.buildAuthResponse({
        userId: existingByEmail.id,
        email: existingByEmail.email,
      });
    }

    const user = await this.repository.createWithSocialAccount({
      provider,
      providerAccountId,
      email,
    });

    return this.buildAuthResponse({ userId: user.id, email: user.email });
  }

  async refreshSession(input: { refreshToken: string }) {
    const tokenHash = this.hashRefreshToken(input.refreshToken);
    const session = await this.repository.findActiveSessionByTokenHash(tokenHash);

    if (!session) {
      throw new InvalidSessionError("invalid session");
    }

    const user = await this.repository.findById(session.userId);
    if (!user) {
      throw new InvalidSessionError("invalid session");
    }

    await this.repository.revokeSession(session.id);
    return this.buildAuthResponse({ userId: user.id, email: user.email });
  }

  async logoutSession(input: { refreshToken: string }) {
    const tokenHash = this.hashRefreshToken(input.refreshToken);
    const session = await this.repository.findActiveSessionByTokenHash(tokenHash);

    if (!session) {
      throw new InvalidSessionError("invalid session");
    }

    await this.repository.revokeSession(session.id);
    return { success: true };
  }

  private async buildAuthResponse(payload: { userId: string; email: string }) {
    const accessToken = await this.issueAccessToken(payload);
    const refreshToken = randomBytes(32).toString("base64url");
    const refreshTokenHash = this.hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);

    await this.repository.createSession({
      userId: payload.userId,
      tokenHash: refreshTokenHash,
      expiresAt,
    });

    return {
      user: { id: payload.userId, email: payload.email },
      token: accessToken,
      refreshToken,
    };
  }

  private hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private async issueAccessToken(payload: { userId: string; email: string }): Promise<string> {
    return new SignJWT({ sub: payload.userId, email: payload.email })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(textEncoder.encode(this.jwtSecret));
  }
}
