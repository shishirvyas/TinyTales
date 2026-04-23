import assert from "node:assert/strict";
import test from "node:test";
import type { AuthRepository, AuthUser, CreateUserInput, SocialLoginProfile } from "./types.js";
import {
  AuthService,
  DuplicateEmailError,
  InvalidCredentialsError,
  InvalidSessionError,
  InvalidSocialTokenError,
  SocialLoginNotConfiguredError,
  type SocialTokenVerifier,
} from "./service.js";

class InMemoryAuthRepository implements AuthRepository {
  private usersByEmail = new Map<string, AuthUser>();
  private usersBySocial = new Map<string, AuthUser>();
  private usersById = new Map<string, AuthUser>();
  private sessionsByHash = new Map<
    string,
    {
      id: string;
      userId: string;
      tokenHash: string;
      expiresAt: Date;
      revokedAt: Date | null;
      lastUsedAt: Date;
      createdAt: Date;
      updatedAt: Date;
    }
  >();

  private socialKey(provider: string, providerAccountId: string): string {
    return `${provider}:${providerAccountId}`;
  }

  async findByEmail(email: string): Promise<AuthUser | null> {
    return this.usersByEmail.get(email) ?? null;
  }

  async findById(userId: string): Promise<AuthUser | null> {
    return this.usersById.get(userId) ?? null;
  }

  async findBySocialAccount(provider: string, providerAccountId: string): Promise<AuthUser | null> {
    return this.usersBySocial.get(this.socialKey(provider, providerAccountId)) ?? null;
  }

  async create(input: CreateUserInput): Promise<AuthUser> {
    const user: AuthUser = {
      id: `${this.usersByEmail.size + 1}`,
      email: input.email,
      passwordHash: input.passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.usersByEmail.set(input.email, user);
    this.usersById.set(user.id, user);
    return user;
  }

  async createWithSocialAccount(input: SocialLoginProfile): Promise<AuthUser> {
    const user = await this.create({
      email: input.email,
      passwordHash: null,
    });

    this.usersBySocial.set(
      this.socialKey(input.provider, input.providerAccountId),
      user,
    );

    return user;
  }

  async linkSocialAccount(userId: string, provider: string, providerAccountId: string): Promise<void> {
    const user = [...this.usersByEmail.values()].find((candidate) => candidate.id === userId);
    if (!user) {
      return;
    }

    this.usersBySocial.set(this.socialKey(provider, providerAccountId), user);
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
    lastUsedAt: Date;
    createdAt: Date;
    updatedAt: Date;
  }> {
    const session = {
      id: `${this.sessionsByHash.size + 1}`,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      lastUsedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.sessionsByHash.set(input.tokenHash, session);
    return session;
  }

  async findActiveSessionByTokenHash(tokenHash: string): Promise<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
    lastUsedAt: Date;
    createdAt: Date;
    updatedAt: Date;
  } | null> {
    const session = this.sessionsByHash.get(tokenHash);
    if (!session) {
      return null;
    }

    if (session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      return null;
    }

    return session;
  }

  async revokeSession(sessionId: string): Promise<void> {
    for (const session of this.sessionsByHash.values()) {
      if (session.id === sessionId) {
        session.revokedAt = new Date();
        session.updatedAt = new Date();
        return;
      }
    }
  }
}

class StubSocialTokenVerifier implements SocialTokenVerifier {
  constructor(
    private readonly claims: {
      sub?: string;
      email?: string;
      email_verified?: boolean;
    },
  ) {}

  async verifyGoogleIdToken(): Promise<{ sub?: string; email?: string; email_verified?: boolean }> {
    return this.claims;
  }
}

test("signup creates user and returns token", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
  );

  const result = await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  assert.equal(result.user.email, "parent@example.com");
  assert.equal(typeof result.token, "string");
  assert.ok(result.token.length > 30);
});

test("signup rejects duplicate emails", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
  );

  await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  await assert.rejects(
    () =>
      service.signup({
        email: "parent@example.com",
        password: "secure-password-123",
      }),
    DuplicateEmailError,
  );
});

test("login rejects invalid password", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
  );

  await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  await assert.rejects(
    () =>
      service.login({
        email: "parent@example.com",
        password: "wrong-password",
      }),
    InvalidCredentialsError,
  );
});

test("google social login creates a user when account does not exist", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
    new StubSocialTokenVerifier({
      sub: "google-user-1",
      email: "parent@example.com",
      email_verified: true,
    }),
  );

  const result = await service.loginWithGoogle({
    idToken: "fake-google-token",
    clientId: "google-client-id-123",
  });

  assert.equal(result.user.email, "parent@example.com");
  assert.equal(typeof result.token, "string");
  assert.equal(typeof result.refreshToken, "string");
  assert.ok(result.token.length > 30);
  assert.ok(result.refreshToken.length > 20);
});

test("google social login links an existing email/password user", async () => {
  const repository = new InMemoryAuthRepository();
  const service = new AuthService(
    repository,
    "test-secret-value-with-minimum-length-12345",
    new StubSocialTokenVerifier({
      sub: "google-user-2",
      email: "parent@example.com",
      email_verified: true,
    }),
  );

  await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  const result = await service.loginWithGoogle({
    idToken: "fake-google-token",
    clientId: "google-client-id-123",
  });
  const socialUser = await repository.findBySocialAccount("google", "google-user-2");

  assert.equal(result.user.email, "parent@example.com");
  assert.ok(socialUser);
  assert.equal(socialUser?.email, "parent@example.com");
});

test("google social login fails when token claims are missing", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
    new StubSocialTokenVerifier({
      sub: "google-user-3",
      email_verified: true,
    }),
  );

  await assert.rejects(
    () =>
      service.loginWithGoogle({
        idToken: "fake-google-token",
        clientId: "google-client-id-123",
      }),
    InvalidSocialTokenError,
  );
});

test("google social login fails when oauth config is missing", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
    new StubSocialTokenVerifier({
      sub: "google-user-4",
      email: "parent@example.com",
      email_verified: true,
    }),
  );

  await assert.rejects(
    () =>
      service.loginWithGoogle({
        idToken: "fake-google-token",
      }),
    SocialLoginNotConfiguredError,
  );
});

test("session refresh rotates refresh token", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
  );

  const signup = await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  const refreshed = await service.refreshSession({
    refreshToken: signup.refreshToken,
  });

  assert.equal(refreshed.user.email, "parent@example.com");
  assert.notEqual(refreshed.refreshToken, signup.refreshToken);
});

test("session logout revokes session", async () => {
  const service = new AuthService(
    new InMemoryAuthRepository(),
    "test-secret-value-with-minimum-length-12345",
  );

  const signup = await service.signup({
    email: "parent@example.com",
    password: "secure-password-123",
  });

  await service.logoutSession({
    refreshToken: signup.refreshToken,
  });

  await assert.rejects(
    () =>
      service.refreshSession({
        refreshToken: signup.refreshToken,
      }),
    InvalidSessionError,
  );
});
