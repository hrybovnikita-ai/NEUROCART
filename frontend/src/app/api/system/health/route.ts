import { connection } from "next/server";
import { success } from "@/lib/api/http";
import { resolvePoolSize } from "@/lib/database";
import { getSystemHealth } from "@/lib/services/health";

export async function GET() {
  await connection();
  try {
    return success(await getSystemHealth());
  } catch (error) {
    console.error("System health check failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return success({
      status: "degraded",
      database: "offline",
      databaseTarget: "unknown",
      connectionPoolSize: resolvePoolSize(),
      aiEngine: "offline",
      models: null,
      checkedAt: new Date().toISOString(),
    });
  }
}
