import "./job-handlers";
import { startJobWorker, recoverJobs } from "./jobs";
import { closeJobQueue } from "./queue";
import { prisma } from "./prisma";
import { tickScheduledTasks } from "./services/scheduler";

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { stopping = true; });

async function run() {
  await startJobWorker();
  console.info("[worker] Application handlers registered; durable recovery enabled.");
  try {
    do {
      await recoverJobs().catch(() => console.error("[worker] Database or handler unavailable; will retry."));
      await tickScheduledTasks().catch(() => console.error("[worker] Scheduler tick failed; will retry."));
      if (process.env.NEUROCART_WORKER_ONCE === "1") break;
      if (!stopping) await new Promise(resolve => setTimeout(resolve, 5000));
    } while (!stopping);
  } finally {
    await closeJobQueue();
    await prisma.$disconnect();
  }
}

void run().catch(() => { console.error("[worker] Startup failed."); process.exitCode = 1; });
