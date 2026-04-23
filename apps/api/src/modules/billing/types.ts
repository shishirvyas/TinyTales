export type BillingPlanCode = "FREE" | "STARTER" | "PRO";
export type BillingStatus = "ACTIVE" | "CANCELED" | "PAST_DUE";

export interface BillingPlan {
  code: BillingPlanCode;
  name: string;
  monthlyPriceUsd: number;
  creditsPerMonth: number;
}

export interface WorkspaceSubscription {
  workspaceId: string;
  planCode: BillingPlanCode;
  status: BillingStatus;
  renewsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BillingWorkspaceMembership {
  workspaceId: string;
  userId: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
}

export interface BillingRepository {
  getWorkspaceMembership(
    workspaceId: string,
    userId: string,
  ): Promise<BillingWorkspaceMembership | null>;
  getSubscription(workspaceId: string): Promise<WorkspaceSubscription | null>;
  upsertSubscription(input: {
    workspaceId: string;
    planCode: BillingPlanCode;
    status: BillingStatus;
    renewsAt: Date | null;
  }): Promise<WorkspaceSubscription>;
}
