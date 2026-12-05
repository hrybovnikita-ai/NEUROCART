import { beforeEach, describe, expect, it, vi } from "vitest";
import { cacheDelete } from "@/lib/cache";

const prismaMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
}));
const aiMock = vi.hoisted(() => ({
  checkAIEngineHealth: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
  databasePoolSize: 10,
}));
vi.mock("@/lib/ai-engine", () => aiMock);

import { getSystemHealth } from "@/lib/services/health";

describe("getSystemHealth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cacheDelete("system-health");
    process.env.DATABASE_URL = "postgresql://neurocart:dev@localhost:5434/neurocart";
  });

  it("reports ok when database and AI engine are healthy", async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ ok: 1 }]);
    aiMock.checkAIEngineHealth.mockResolvedValue({
      status: "ok",
      engine: "NEUROCART Local AI Engine",
      models: { recommendations: "ready", visualSearch: "ready" },
    });
    const health = await getSystemHealth();
    expect(health.status).toBe("ok");
    expect(health.database).toBe("online");
    expect(health.databaseTarget).toBe("local");
    expect(health.connectionPoolSize).toBe(10);
    expect(health.aiEngine).toBe("online");
  });

  it("degrades when the AI engine is offline", async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ ok: 1 }]);
    aiMock.checkAIEngineHealth.mockResolvedValue(null);
    const health = await getSystemHealth();
    expect(health.status).toBe("degraded");
    expect(health.aiEngine).toBe("offline");
  });
});