import assert from "node:assert/strict";
import test from "node:test";
import {
  BillingAccessDeniedError,
  BillingService,
  BillingWorkspaceNotFoundError,
} from "./service.js";
import type {
  BillingRepository,
  BillingStatus,
  BillingWorkspaceMembership,
  WorkspaceSubscription,
  BillingPlanCode,
} from "./types.js";

class InMemoryBillingRepository implements BillingRepository {
  memberships = new Map<string, BillingWorkspaceMembership>();
  subscriptions = new Map<string, WorkspaceSubscription>();

  addMembership(membership: BillingWorkspaceMembership) {
    this.memberships.set(`${membership.workspaceId}:${membership.userId}`, membership);
  }

  async getWorkspaceMembership(
    workspaceId: string,
    userId: string,
  ): Promise<BillingWorkspaceMembership | null> {
    return this.memberships.get(`${workspaceId}:${userId}`) ?? null;
  }

  async getSubscription(workspaceId: string): Promise<WorkspaceSubscription | null> {
    return this.subscriptions.get(workspaceId) ?? null;
  }

  async upsertSubscription(input: {
    workspaceId: string;
    planCode: BillingPlanCode;
    status: BillingStatus;
    renewsAt: Date | null;
  }): Promise<WorkspaceSubscription> {
    const existing = this.subscriptions.get(input.workspaceId);
    const next: WorkspaceSubscription = {
      workspaceId: input.workspaceId,
      planCode: input.planCode,
      status: input.status,
      renewsAt: input.renewsAt,
      createdAt: existing?.createdAt ?? new Date(),
      updatedAt: new Date(),
    };

    this.subscriptions.set(input.workspaceId, next);
    return next;
  }
}

test("billing plans list includes expected plans", () => {
  const service = new BillingService(new InMemoryBillingRepository());

  const plans = service.listPlans();

  assert.equal(plans.length, 3);
  assert.equal(plans[0]?.code, "FREE");
  assert.equal(plans[1]?.code, "STARTER");
  assert.equal(plans[2]?.code, "PRO");
});

test("workspace subscription defaults to free", async () => {
  const repository = new InMemoryBillingRepository();
  repository.addMembership({
    workspaceId: "w1",
    userId: "u1",
    role: "OWNER",
  });
  const service = new BillingService(repository);

  const subscription = await service.getWorkspaceSubscription({
    workspaceId: "w1",
    userId: "u1",
  });

  assert.equal(subscription.planCode, "FREE");
  assert.equal(subscription.status, "ACTIVE");
});

test("owner can update workspace plan", async () => {
  const repository = new InMemoryBillingRepository();
  repository.addMembership({
    workspaceId: "w1",
    userId: "u1",
    role: "OWNER",
  });
  const service = new BillingService(repository);

  const updated = await service.updateWorkspacePlan({
    workspaceId: "w1",
    userId: "u1",
    planCode: "PRO",
  });

  assert.equal(updated.planCode, "PRO");
  assert.equal(updated.status, "ACTIVE");
});

test("non-owners cannot update workspace plan", async () => {
  const repository = new InMemoryBillingRepository();
  repository.addMembership({
    workspaceId: "w1",
    userId: "u2",
    role: "ADMIN",
  });
  const service = new BillingService(repository);

  await assert.rejects(
    () =>
      service.updateWorkspacePlan({
        workspaceId: "w1",
        userId: "u2",
        planCode: "STARTER",
      }),
    BillingAccessDeniedError,
  );
});

test("missing membership returns not found", async () => {
  const service = new BillingService(new InMemoryBillingRepository());

  await assert.rejects(
    () =>
      service.getWorkspaceSubscription({
        workspaceId: "missing",
        userId: "u1",
      }),
    BillingWorkspaceNotFoundError,
  );
});
