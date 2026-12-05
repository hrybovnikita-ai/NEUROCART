import { Queue, Worker, type JobsOptions } from "bullmq";
import IORedis from "ioredis";
import { getRedisUrl } from "@/lib/redis";
import { log } from "@/lib/logging";

const QUEUE_NAME = "neurocart-jobs";
let connection: IORedis | null | undefined;
let queue: Queue | null = null;
let worker: Worker | null = null;

export function getBullConnection() {
  if (connection !== undefined) return connection;
  const url = getRedisUrl();
  if (!url) {
    connection = null;
    return null;
  }
  try {
    connection = new IORedis(url, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: true,
      connectTimeout: 1500,
      retryStrategy: () => null,
      enableOfflineQueue: false,
    });
    connection.on("error", () => log.error("bullmq_connection_error", {}));
    return connection;
  } catch (error) {
    log.error("bullmq_connection_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    connection = null;
    return null;
  }
}

export async function getJobQueue() {
  const conn = getBullConnection();
  if (!conn) return null;
  if (!queue) {
    if (conn.status !== "ready") {
      try {
        await conn.connect();
      } catch (error) {
        log.error("bullmq_connect_failed", {
          error: error instanceof Error ? error.message : String(error),
        });
        return null;
      }
    }
    queue = new Queue(QUEUE_NAME, { connection: conn });
  }
  return queue;
}

export async function enqueueBullJob(
  name: string,
  data: Record<string, unknown>,
  options?: JobsOptions,
) {
  const q = await getJobQueue();
  if (!q) return null;
  try { return await q.add(name, data, {
    removeOnComplete: 100,
    removeOnFail: 200,
    attempts: options?.attempts ?? 5,
    backoff: options?.backoff ?? { type: "exponential", delay: 2_000 },
    ...options,
  }); } catch { return null; }
}

type BullHandler = (data: Record<string, unknown>) => Promise<void>;

const bullHandlers = new Map<string, BullHandler>();

export function registerBullHandler(name: string, handler: BullHandler) {
  bullHandlers.set(name, handler);
}

export async function ensureBullWorker() {
  if (process.env.NEUROCART_JOB_WORKER !== "1") return null;
  if (worker) return worker;
  const conn = getBullConnection();
  if (!conn) return null;
  if (conn.status !== "ready") {
    try {
      await conn.connect();
    } catch {
      return null;
    }
  }
  worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const handler = bullHandlers.get(job.name);
      if (!handler) {
        throw new Error(`No BullMQ handler for "${job.name}"`);
      }
      await handler(job.data as Record<string, unknown>);
    },
    { connection: conn, concurrency: 2 },
  );
  worker.on("failed", (job, error) => {
    log.error("bullmq_job_failed", {
      jobId: job?.id,
      name: job?.name,
      error: error.message,
    });
  });
  return worker;
}

export async function closeJobQueue() {
  await worker?.close();
  await queue?.close();
  connection?.disconnect();
  worker = null; queue = null; connection = undefined;
}

export function bullmqStatus() {
  const url = getRedisUrl();
  return {
    configured: Boolean(url),
    connected: connection?.status === "ready",
    queue: QUEUE_NAME,
    handlers: [...bullHandlers.keys()],
  };
}
