CREATE TYPE "BillingPlanCode" AS ENUM ('FREE', 'STARTER', 'PRO');
CREATE TYPE "BillingStatus" AS ENUM ('ACTIVE', 'CANCELED', 'PAST_DUE');

CREATE TABLE "WorkspaceSubscription" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "planCode" "BillingPlanCode" NOT NULL DEFAULT 'FREE',
  "status" "BillingStatus" NOT NULL DEFAULT 'ACTIVE',
  "renewsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WorkspaceSubscription_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WorkspaceSubscription_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "WorkspaceSubscription_workspaceId_key" ON "WorkspaceSubscription"("workspaceId");
CREATE INDEX "WorkspaceSubscription_planCode_idx" ON "WorkspaceSubscription"("planCode");
