import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { buildPgPoolConfig, describeDatabaseTarget, resolvePoolSize } from "@/lib/database";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const databasePoolSize = resolvePoolSize();

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  const meta = describeDatabaseTarget(connectionString);
  if (meta.pooled && process.env.NODE_ENV === "production") {
    // Runtime may use a pooler; migrations must use DIRECT_DATABASE_URL / DATABASE_URL_UNPOOLED.
    console.info(
      `[prisma] Using pooled ${meta.target} connection (${meta.host}); pool max=${databasePoolSize}`,
    );
  }
  return new PrismaClient({
    adapter: new PrismaPg(buildPgPoolConfig(connectionString)),
  });
}

function hasWorkspaceDelegates(client: PrismaClient | undefined) {
  return Boolean(
    client &&
      "userProfile" in client &&
      "userSettings" in client &&
      "notification" in client &&
      "aiPrediction" in client &&
      "aiModelMetadata" in client &&
      "backgroundJob" in client &&
      "auditLog" in client &&
      "backupRecord" in client &&
      "productEmbedding" in client &&
      "trainingExperiment" in client &&
      "workspace" in client &&
      "workspaceMember" in client &&
      "featureFlag" in client &&
      "onboardingState" in client,
  );
}

const cached = globalForPrisma.prisma;
export const prisma =
  process.env.NODE_ENV !== "production" && !hasWorkspaceDelegates(cached)
    ? createPrismaClient()
    : (cached ?? createPrismaClient());

// Cache across hot reload in development and across request handlers in long-lived Node runtimes.
globalForPrisma.prisma = prisma;
