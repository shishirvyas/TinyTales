# StorySpark Kids Video Factory

Production-grade AI SaaS monorepo for automated kids story-to-video generation and publishing.

## Services

- apps/web: Next.js dashboard app (TypeScript + Tailwind)
- apps/api: Fastify API (validation, logging, rate limiting baseline)
- apps/worker: BullMQ background worker service
- packages/core: Shared domain module
- packages/db: Prisma schema, client, and migrations
- packages/config: Shared tooling assets

## API Baseline Endpoints

- GET /health
- POST /auth/signup
- POST /auth/login
- POST /auth/social/google
- POST /auth/session/refresh
- POST /auth/session/logout
- GET /billing/plans
- GET /workspaces
- POST /workspaces
- GET /workspaces/:workspaceId
- GET /workspaces/:workspaceId/members
- POST /workspaces/:workspaceId/members
- PATCH /workspaces/:workspaceId/members/:memberUserId/role
- GET /workspaces/:workspaceId/billing/subscription
- PUT /workspaces/:workspaceId/billing/subscription

## Prerequisites

- Node.js 20+
- Docker Desktop (for local PostgreSQL + Redis)

## Local Setup

1. Install dependencies:
	- npm install
2. Copy environment file:
	- Copy .env.example to .env and adjust values as needed.
3. Start infrastructure:
	- npm run docker:up
4. Generate Prisma client:
	- npm run db:generate
5. Start development services:
	- npm run dev

## Quality Gates

- npm run lint
- npm run typecheck
- npm run test
- npm run build

## Workspace Control Files

- AGENT.md: Autonomous execution contract
- RULES.md: Engineering, security, and quality requirements
- TASKS.md: Master roadmap with task status
