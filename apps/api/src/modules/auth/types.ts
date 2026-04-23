export interface AuthUser {
  id: string;
  email: string;
  passwordHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string | null;
}

export interface SocialAccount {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
  createdAt: Date;
}

export interface SocialLoginProfile {
  provider: string;
  providerAccountId: string;
  email: string;
}

export interface AuthSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUser | null>;
  findBySocialAccount(provider: string, providerAccountId: string): Promise<AuthUser | null>;
  findById(userId: string): Promise<AuthUser | null>;
  create(input: CreateUserInput): Promise<AuthUser>;
  createWithSocialAccount(input: SocialLoginProfile): Promise<AuthUser>;
  linkSocialAccount(userId: string, provider: string, providerAccountId: string): Promise<void>;
  createSession(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<AuthSession>;
  findActiveSessionByTokenHash(tokenHash: string): Promise<AuthSession | null>;
  revokeSession(sessionId: string): Promise<void>;
}
