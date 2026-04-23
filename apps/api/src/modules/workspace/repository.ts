import { prisma } from "@storyspark/db";
import type {
  WorkspaceMemberSummary,
  WorkspaceRepository,
  WorkspaceRole,
  WorkspaceSummary,
} from "./types.js";

const toWorkspaceSummary = (membership: {
  role: WorkspaceRole;
  workspace: {
    id: string;
    name: string;
    slug: string;
    createdAt: Date;
    updatedAt: Date;
  };
}): WorkspaceSummary => ({
  id: membership.workspace.id,
  name: membership.workspace.name,
  slug: membership.workspace.slug,
  createdAt: membership.workspace.createdAt,
  updatedAt: membership.workspace.updatedAt,
  role: membership.role,
});

const toMemberSummary = (member: {
  userId: string;
  role: WorkspaceRole;
  createdAt: Date;
  user: { email: string };
}): WorkspaceMemberSummary => ({
  userId: member.userId,
  email: member.user.email,
  role: member.role,
  createdAt: member.createdAt,
});

export class PrismaWorkspaceRepository implements WorkspaceRepository {
  async findBySlug(slug: string): Promise<WorkspaceSummary | null> {
    const membership = await prisma.workspaceMember.findFirst({
      where: {
        role: "OWNER",
        workspace: {
          slug,
        },
      },
      include: {
        workspace: true,
      },
    });

    return membership ? toWorkspaceSummary(membership) : null;
  }

  async createWorkspaceWithOwner(input: {
    name: string;
    slug: string;
    ownerUserId: string;
  }): Promise<WorkspaceSummary> {
    const workspace = await prisma.workspace.create({
      data: {
        name: input.name,
        slug: input.slug,
      },
    });

    await prisma.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: input.ownerUserId,
        role: "OWNER",
      },
    });

    const ownerMembership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: workspace.id,
          userId: input.ownerUserId,
        },
      },
      include: {
        workspace: true,
      },
    });

    if (!ownerMembership) {
      throw new Error("workspace owner membership was not created");
    }

    return toWorkspaceSummary(ownerMembership);
  }

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId,
      },
      include: {
        workspace: true,
      },
      orderBy: {
        workspace: {
          createdAt: "desc",
        },
      },
    });

    return memberships.map(toWorkspaceSummary);
  }

  async getForUser(workspaceId: string, userId: string): Promise<WorkspaceSummary | null> {
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      include: {
        workspace: true,
      },
    });

    return membership ? toWorkspaceSummary(membership) : null;
  }

  async getMembership(workspaceId: string, userId: string): Promise<WorkspaceMemberSummary | null> {
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    return membership ? toMemberSummary(membership) : null;
  }

  async findUserByEmail(email: string): Promise<{ id: string; email: string } | null> {
    const user = await prisma.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
        email: true,
      },
    });

    return user;
  }

  async listMembers(workspaceId: string): Promise<WorkspaceMemberSummary[]> {
    const members = await prisma.workspaceMember.findMany({
      where: {
        workspaceId,
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return members.map(toMemberSummary);
  }

  async upsertMembership(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary> {
    const membership = await prisma.workspaceMember.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: input.workspaceId,
          userId: input.userId,
        },
      },
      update: {
        role: input.role,
      },
      create: {
        workspaceId: input.workspaceId,
        userId: input.userId,
        role: input.role,
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    return toMemberSummary(membership);
  }

  async setMemberRole(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary | null> {
    const existing = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: input.workspaceId,
          userId: input.userId,
        },
      },
    });

    if (!existing) {
      return null;
    }

    const membership = await prisma.workspaceMember.update({
      where: {
        workspaceId_userId: {
          workspaceId: input.workspaceId,
          userId: input.userId,
        },
      },
      data: {
        role: input.role,
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    return toMemberSummary(membership);
   }
 }
