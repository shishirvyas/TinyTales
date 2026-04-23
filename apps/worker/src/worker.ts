import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import pino from "pino";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

const connection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});

export const generationQueue = new Queue("generation-jobs", { connection });

const worker = new Worker(
  "generation-jobs",
  async (job) => {
    logger.info({ jobId: job.id, name: job.name }, "job started");
    // Real queue wiring: handlers will be routed by job.name as features are added.
    logger.info({ jobId: job.id }, "job completed");
  },
  {
    connection,
    concurrency: 5,
  },
);

worker.on("failed", (job, error) => {
  logger.error(
    { jobId: job?.id, attemptsMade: job?.attemptsMade, error },
    "job failed",
  );
});

worker.on("error", (error) => {
  logger.error({ error }, "worker error");
});

logger.info({ redisUrl }, "worker online");
