import type {
  WorkspaceMemberSummary,
  WorkspaceRepository,
  WorkspaceRole,
  WorkspaceSummary,
} from "./types.js";

export class WorkspaceNameTakenError extends Error {}
export class WorkspaceAccessDeniedError extends Error {}
export class WorkspaceNotFoundError extends Error {}
export class WorkspaceMemberNotFoundError extends Error {}
export class WorkspaceUserNotFoundError extends Error {}

const slugify = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export class WorkspaceService {
  constructor(private readonly repository: WorkspaceRepository) {}

  async createWorkspace(input: {
    name: string;
    ownerUserId: string;
  }): Promise<WorkspaceSummary> {
    const cleanedName = input.name.trim();
    const slugBase = slugify(cleanedName);
    const slug = slugBase || `workspace-${Date.now().toString(36)}`;

    const existing = await this.repository.findBySlug(slug);
    if (existing) {
      throw new WorkspaceNameTakenError("workspace slug already exists");
    }

    return this.repository.createWorkspaceWithOwner({
      name: cleanedName,
      slug,
      ownerUserId: input.ownerUserId,
    });
  }

  async listWorkspaces(input: { userId: string }): Promise<WorkspaceSummary[]> {
    return this.repository.listForUser(input.userId);
  }

  async getWorkspace(input: {
    workspaceId: string;
    userId: string;
  }): Promise<WorkspaceSummary> {
    const workspace = await this.repository.getForUser(input.workspaceId, input.userId);

    if (!workspace) {
      throw new WorkspaceNotFoundError("workspace not found");
    }

    return workspace;
  }

  async listMembers(input: {
    workspaceId: string;
    userId: string;
  }): Promise<WorkspaceMemberSummary[]> {
    await this.requireWorkspaceAccess(input.workspaceId, input.userId);
    return this.repository.listMembers(input.workspaceId);
  }

  async addMember(input: {
    workspaceId: string;
    actorUserId: string;
    memberEmail: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary> {
    const actor = await this.requireWorkspaceAccess(input.workspaceId, input.actorUserId);
    if (actor.role === "MEMBER") {
      throw new WorkspaceAccessDeniedError("insufficient permissions");
    }

    const user = await this.repository.findUserByEmail(input.memberEmail.trim().toLowerCase());
    if (!user) {
      throw new WorkspaceUserNotFoundError("user not found");
    }

    return this.repository.upsertMembership({
      workspaceId: input.workspaceId,
      userId: user.id,
      role: input.role,
    });
  }

  async updateRole(input: {
    workspaceId: string;
    actorUserId: string;
    memberUserId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary> {
    const actor = await this.requireWorkspaceAccess(input.workspaceId, input.actorUserId);
    if (actor.role !== "OWNER") {
      throw new WorkspaceAccessDeniedError("only owners can change roles");
    }

    const member = await this.repository.getMembership(input.workspaceId, input.memberUserId);
    if (!member) {
      throw new WorkspaceMemberNotFoundError("member not found");
    }

    const updated = await this.repository.setMemberRole({
      workspaceId: input.workspaceId,
      userId: input.memberUserId,
      role: input.role,
    });

    if (!updated) {
      throw new WorkspaceMemberNotFoundError("member not found");
    }

    return updated;
  }

  private async requireWorkspaceAccess(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceMemberSummary> {
    const membership = await this.repository.getMembership(workspaceId, userId);
    if (!membership) {
      throw new WorkspaceAccessDeniedError("workspace access denied");
    }

    return membership;
  }
}
