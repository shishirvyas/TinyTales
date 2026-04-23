import { prisma } from "@storyspark/db";
import type {
  AuthRepository,
  AuthSession,
  AuthUser,
  CreateUserInput,
  SocialLoginProfile,
} from "./types.js";

const toAuthUser = (user: {
  id: string;
  email: string;
  passwordHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AuthUser => ({
  id: user.id,
  email: user.email,
  passwordHash: user.passwordHash,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const toAuthSession = (session: {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}): AuthSession => ({
  id: session.id,
  userId: session.userId,
  tokenHash: session.tokenHash,
  expiresAt: session.expiresAt,
  revokedAt: session.revokedAt,
  lastUsedAt: session.lastUsedAt,
  createdAt: session.createdAt,
  updatedAt: session.updatedAt,
});

export class PrismaAuthRepository implements AuthRepository {
  async findByEmail(email: string): Promise<AuthUser | null> {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    return user ? toAuthUser(user) : null;
  }

  async findById(userId: string): Promise<AuthUser | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    return user ? toAuthUser(user) : null;
  }

  async findBySocialAccount(provider: string, providerAccountId: string): Promise<AuthUser | null> {
    const socialAccount = await prisma.socialAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider,
          providerAccountId,
        },
      },
      include: {
        user: true,
      },
    });

    return socialAccount ? toAuthUser(socialAccount.user) : null;
  }

  async create(input: CreateUserInput): Promise<AuthUser> {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
      },
    });

    return toAuthUser(user);
  }

  async createWithSocialAccount(input: SocialLoginProfile): Promise<AuthUser> {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash: null,
        socialAccounts: {
          create: {
            provider: input.provider,
            providerAccountId: input.providerAccountId,
          },
        },
      },
    });

    return toAuthUser(user);
  }

  async linkSocialAccount(userId: string, provider: string, providerAccountId: string): Promise<void> {
    await prisma.socialAccount.upsert({
      where: {
        provider_providerAccountId: {
          provider,
          providerAccountId,
        },
      },
      update: {
        userId,
      },
      create: {
        userId,
        provider,
        providerAccountId,
      },
    });
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<AuthSession> {
    const session = await prisma.session.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });

    return toAuthSession(session);
  }

  async findActiveSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    const session = await prisma.session.findUnique({
      where: {
        tokenHash,
      },
    });

    if (!session) {
      return null;
    }

    if (session.revokedAt) {
      return null;
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      return null;
    }

    return toAuthSession(session);
  }

  async revokeSession(sessionId: string): Promise<void> {
    await prisma.session.update({
      where: {
        id: sessionId,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
