import { prisma } from "@storyspark/db";
import type {
  BillingRepository,
  BillingStatus,
  BillingWorkspaceMembership,
  WorkspaceSubscription,
  BillingPlanCode,
} from "./types.js";

const toSubscription = (subscription: {
  workspaceId: string;
  planCode: BillingPlanCode;
  status: BillingStatus;
  renewsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): WorkspaceSubscription => ({
  workspaceId: subscription.workspaceId,
  planCode: subscription.planCode,
  status: subscription.status,
  renewsAt: subscription.renewsAt,
  createdAt: subscription.createdAt,
  updatedAt: subscription.updatedAt,
});

export class PrismaBillingRepository implements BillingRepository {
  async getWorkspaceMembership(
    workspaceId: string,
    userId: string,
  ): Promise<BillingWorkspaceMembership | null> {
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      select: {
        workspaceId: true,
        userId: true,
        role: true,
      },
    });

    return membership;
  }

  async getSubscription(workspaceId: string): Promise<WorkspaceSubscription | null> {
    const subscription = await prisma.workspaceSubscription.findUnique({
      where: {
        workspaceId,
      },
    });

    return subscription ? toSubscription(subscription) : null;
  }

  async upsertSubscription(input: {
    workspaceId: string;
    planCode: BillingPlanCode;
    status: BillingStatus;
    renewsAt: Date | null;
  }): Promise<WorkspaceSubscription> {
    const subscription = await prisma.workspaceSubscription.upsert({
      where: {
        workspaceId: input.workspaceId,
      },
      update: {
        planCode: input.planCode,
        status: input.status,
        renewsAt: input.renewsAt,
      },
      create: {
        workspaceId: input.workspaceId,
        planCode: input.planCode,
        status: input.status,
        renewsAt: input.renewsAt,
      },
    });

    return toSubscription(subscription);
  }
}
