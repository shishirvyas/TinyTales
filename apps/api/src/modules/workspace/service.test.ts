import assert from "node:assert/strict";
import test from "node:test";
import {
  WorkspaceAccessDeniedError,
  WorkspaceNameTakenError,
  WorkspaceService,
  WorkspaceUserNotFoundError,
} from "./service.js";
import type {
  WorkspaceMemberSummary,
  WorkspaceRepository,
  WorkspaceRole,
  WorkspaceSummary,
} from "./types.js";

class InMemoryWorkspaceRepository implements WorkspaceRepository {
  private workspaces = new Map<string, WorkspaceSummary>();
  private memberships = new Map<string, WorkspaceMemberSummary[]>();
  private usersByEmail = new Map<string, { id: string; email: string }>();

  addUser(user: { id: string; email: string }) {
    this.usersByEmail.set(user.email.toLowerCase(), user);
  }

  private membershipKey(workspaceId: string, userId: string): string {
    return `${workspaceId}:${userId}`;
  }

  async findBySlug(slug: string): Promise<WorkspaceSummary | null> {
    for (const workspace of this.workspaces.values()) {
      if (workspace.slug === slug) {
        return workspace;
      }
    }

    return null;
  }

  async createWorkspaceWithOwner(input: {
    name: string;
    slug: string;
    ownerUserId: string;
  }): Promise<WorkspaceSummary> {
    const workspace: WorkspaceSummary = {
      id: `${this.workspaces.size + 1}`,
      name: input.name,
      slug: input.slug,
      createdAt: new Date(),
      updatedAt: new Date(),
      role: "OWNER",
    };

    this.workspaces.set(workspace.id, workspace);

    const ownerEmail = [...this.usersByEmail.values()].find(
      (user) => user.id === input.ownerUserId,
    )?.email;

    this.memberships.set(workspace.id, [
      {
        userId: input.ownerUserId,
        email: ownerEmail ?? "owner@example.com",
        role: "OWNER",
        createdAt: new Date(),
      },
    ]);

    return workspace;
  }

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    return [...this.workspaces.values()].filter((workspace) => {
      const member = this.memberships
        .get(workspace.id)
        ?.find((candidate) => candidate.userId === userId);

      return Boolean(member);
    });
  }

  async getForUser(workspaceId: string, userId: string): Promise<WorkspaceSummary | null> {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) {
      return null;
    }

    const member = this.memberships
      .get(workspaceId)
      ?.find((candidate) => candidate.userId === userId);

    return member ? { ...workspace, role: member.role } : null;
  }

  async getMembership(workspaceId: string, userId: string): Promise<WorkspaceMemberSummary | null> {
    return (
      this.memberships
        .get(workspaceId)
        ?.find((candidate) => candidate.userId === userId) ?? null
    );
  }

  async findUserByEmail(email: string): Promise<{ id: string; email: string } | null> {
    return this.usersByEmail.get(email.toLowerCase()) ?? null;
  }

  async listMembers(workspaceId: string): Promise<WorkspaceMemberSummary[]> {
    return this.memberships.get(workspaceId) ?? [];
  }

  async upsertMembership(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary> {
    const members = this.memberships.get(input.workspaceId) ?? [];
    const existing = members.find((member) => member.userId === input.userId);
    const email = [...this.usersByEmail.values()].find((user) => user.id === input.userId)?.email;

    if (existing) {
      existing.role = input.role;
      return existing;
    }

    const created: WorkspaceMemberSummary = {
      userId: input.userId,
      email: email ?? "member@example.com",
      role: input.role,
      createdAt: new Date(),
    };

    members.push(created);
    this.memberships.set(input.workspaceId, members);

    return created;
  }

  async setMemberRole(input: {
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): Promise<WorkspaceMemberSummary | null> {
    const members = this.memberships.get(input.workspaceId) ?? [];
    const member = members.find((candidate) => candidate.userId === input.userId);

    if (!member) {
      return null;
    }

    member.role = input.role;
    return member;
  }
}

test("create workspace creates owner membership", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  const service = new WorkspaceService(repository);

  const result = await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  assert.equal(result.name, "Family Tales");
  assert.equal(result.slug, "family-tales");

  const members = await repository.listMembers(result.id);
  assert.equal(members.length, 1);
  assert.equal(members[0]?.role, "OWNER");
});

test("create workspace rejects duplicate slug", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  const service = new WorkspaceService(repository);

  await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  await assert.rejects(
    () =>
      service.createWorkspace({
        name: "Family Tales",
        ownerUserId: "owner-1",
      }),
    WorkspaceNameTakenError,
  );
});

test("owner can add members by email", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  repository.addUser({ id: "member-1", email: "member@example.com" });
  const service = new WorkspaceService(repository);

  const workspace = await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  const created = await service.addMember({
    workspaceId: workspace.id,
    actorUserId: "owner-1",
    memberEmail: "member@example.com",
    role: "MEMBER",
  });

  assert.equal(created.userId, "member-1");
  assert.equal(created.role, "MEMBER");
});

test("members cannot add members", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  repository.addUser({ id: "member-1", email: "member@example.com" });
  repository.addUser({ id: "member-2", email: "member2@example.com" });
  const service = new WorkspaceService(repository);

  const workspace = await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  await service.addMember({
    workspaceId: workspace.id,
    actorUserId: "owner-1",
    memberEmail: "member@example.com",
    role: "MEMBER",
  });

  await assert.rejects(
    () =>
      service.addMember({
        workspaceId: workspace.id,
        actorUserId: "member-1",
        memberEmail: "member2@example.com",
        role: "MEMBER",
      }),
    WorkspaceAccessDeniedError,
  );
});

test("add member fails when user does not exist", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  const service = new WorkspaceService(repository);

  const workspace = await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  await assert.rejects(
    () =>
      service.addMember({
        workspaceId: workspace.id,
        actorUserId: "owner-1",
        memberEmail: "missing@example.com",
        role: "MEMBER",
      }),
    WorkspaceUserNotFoundError,
  );
});

test("only owners can change roles", async () => {
  const repository = new InMemoryWorkspaceRepository();
  repository.addUser({ id: "owner-1", email: "owner@example.com" });
  repository.addUser({ id: "member-1", email: "member@example.com" });
  const service = new WorkspaceService(repository);

  const workspace = await service.createWorkspace({
    name: "Family Tales",
    ownerUserId: "owner-1",
  });

  await service.addMember({
    workspaceId: workspace.id,
    actorUserId: "owner-1",
    memberEmail: "member@example.com",
    role: "MEMBER",
  });

  const updated = await service.updateRole({
    workspaceId: workspace.id,
    actorUserId: "owner-1",
    memberUserId: "member-1",
    role: "ADMIN",
  });

  assert.equal(updated.role, "ADMIN");

  await assert.rejects(
    () =>
      service.updateRole({
        workspaceId: workspace.id,
        actorUserId: "member-1",
        memberUserId: "owner-1",
        role: "MEMBER",
      }),
    WorkspaceAccessDeniedError,
  );
});
