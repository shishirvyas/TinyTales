export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  role: WorkspaceRole;
}

export interface WorkspaceMemberSummary {
  userId: string;
  email: string;
  role: WorkspaceRole;
  createdAt: Date;
}

export interface WorkspaceRepository {
  findBySlug(slug: string): Promise<WorkspaceSummary | null>;
  createWorkspaceWithOwner(input: {
    name: string;
    slug: string;
    ownerUserId: string;
  }): Promise<WorkspaceSummary>;
  listForUser(userId: string): Promise<WorkspaceSummary[]>;
  getForUser(workspaceId: string, userId: string): Promise<WorkspaceSummary | null>;
  getMembership(workspaceId: string, userId: string): Promise<WorkspaceMemberSummary | null>;
  findUserByEmail(email: string): Promise<{ id: string; email: string } | null>;
  listMembers(workspaceId: string): Promise<WorkspaceMemberSummary[]>;
  upsertMembership(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary>;
  setMemberRole(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary | null>;
}
