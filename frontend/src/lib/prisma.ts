import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { resolvePoolSize } from "@/lib/database";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const databasePoolSize = resolvePoolSize();

function createPrismaClient() {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      max: databasePoolSize,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      allowExitOnIdle: process.env.NODE_ENV !== "production",
      keepAlive: true,
    }),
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
      "productEmbedding" in client,
  );
}

const cached = globalForPrisma.prisma;
export const prisma =
  process.env.NODE_ENV !== "production" && !hasWorkspaceDelegates(cached)
    ? createPrismaClient()
    : (cached ?? createPrismaClient());

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
