import type {
  BillingPlan,
  BillingPlanCode,
  BillingRepository,
  WorkspaceSubscription,
} from "./types.js";

export class BillingAccessDeniedError extends Error {}
export class BillingWorkspaceNotFoundError extends Error {}

const BILLING_PLANS: BillingPlan[] = [
  {
    code: "FREE",
    name: "Free",
    monthlyPriceUsd: 0,
    creditsPerMonth: 30,
  },
  {
    code: "STARTER",
    name: "Starter",
    monthlyPriceUsd: 19,
    creditsPerMonth: 250,
  },
  {
    code: "PRO",
    name: "Pro",
    monthlyPriceUsd: 79,
    creditsPerMonth: 1500,
  },
];

export class BillingService {
  constructor(private readonly repository: BillingRepository) {}

  listPlans(): BillingPlan[] {
    return BILLING_PLANS;
  }

  async getWorkspaceSubscription(input: {
    workspaceId: string;
    userId: string;
  }): Promise<WorkspaceSubscription> {
    const membership = await this.repository.getWorkspaceMembership(input.workspaceId, input.userId);
    if (!membership) {
      throw new BillingWorkspaceNotFoundError("workspace not found");
    }

    const existing = await this.repository.getSubscription(input.workspaceId);
    if (existing) {
      return existing;
    }

    return this.repository.upsertSubscription({
      workspaceId: input.workspaceId,
      planCode: "FREE",
      status: "ACTIVE",
      renewsAt: null,
    });
  }

  async updateWorkspacePlan(input: {
    workspaceId: string;
    userId: string;
    planCode: BillingPlanCode;
  }): Promise<WorkspaceSubscription> {
    const membership = await this.repository.getWorkspaceMembership(input.workspaceId, input.userId);
    if (!membership) {
      throw new BillingWorkspaceNotFoundError("workspace not found");
    }

    if (membership.role !== "OWNER") {
      throw new BillingAccessDeniedError("only workspace owners can update plan");
    }

    return this.repository.upsertSubscription({
      workspaceId: input.workspaceId,
      planCode: input.planCode,
      status: "ACTIVE",
      renewsAt: input.planCode === "FREE" ? null : new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
    });
   }
 }
