import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  withAuthenticatedUser: vi.fn(async (_request: Request, handler: (ownerId: string) => Promise<Response>) =>
    handler("owner-eng")),
}));

vi.mock("@/lib/api/http", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/http")>("@/lib/api/http");
  return {
    ...actual,
    withAuthenticatedUser: auth.withAuthenticatedUser,
  };
});

const scheduler = vi.hoisted(() => ({
  listScheduledTasks: vi.fn(async () => [{ id: "t1", name: "heartbeat", cron: "*/5 * * * *" }]),
  createScheduledTask: vi.fn(async () => ({ id: "t2", name: "nightly" })),
  deleteScheduledTask: vi.fn(async () => ({ ok: true })),
  setScheduledTaskEnabled: vi.fn(async () => ({ id: "t1", enabled: true })),
  tickScheduledTasks: vi.fn(async () => ({ fired: 1, checked: 2 })),
}));

const events = vi.hoisted(() => ({
  listOwnerEvents: vi.fn(async () => [{ id: "e1", eventType: "scheduler.fired", status: "published" }]),
  emitPlatformEvent: vi.fn(async () => ({ id: "e2" })),
}));

const files = vi.hoisted(() => ({
  listFiles: vi.fn(async () => [{ id: "f1", name: "catalog.csv", sizeBytes: 12 }]),
  storeFile: vi.fn(async () => ({ id: "f2", name: "catalog.csv", sizeBytes: 12 })),
  readFileContent: vi.fn(async () => ({
    id: "f2",
    name: "catalog.csv",
    mimeType: "text/csv",
    sizeBytes: 12,
    checksum: "abc",
    contentBase64: Buffer.from("a,b\n1,2\n").toString("base64"),
    source: "postgres",
  })),
  deleteFile: vi.fn(async () => ({ ok: true })),
}));

const schemaHistory = vi.hoisted(() => ({
  listSchemaSnapshots: vi.fn(async () => [{ id: "s1", checksum: "x", tableCount: 40 }]),
  captureSchemaSnapshot: vi.fn(async () => ({ id: "s2", checksum: "y", tableCount: 41 })),
  compareSchemaSnapshots: vi.fn(async () => ({ identical: false })),
}));

const recordHistory = vi.hoisted(() => ({
  listRecordRevisions: vi.fn(async () => [{ id: "r1", revision: 1, entityType: "product" }]),
  captureRecordRevision: vi.fn(async () => ({ id: "r2", revision: 2 })),
  compareRecordRevisions: vi.fn(async () => ({ identical: false })),
  getRecordRevision: vi.fn(async () => ({ id: "r1", revision: 1 })),
}));

const resources = vi.hoisted(() => ({
  resourceSnapshot: vi.fn(async () => ({
    limits: { maxCpuPercent: 70 },
    usage: { cpuPercent: 5 },
    pressure: { ok: true, hits: [] },
    trainingAllowed: true,
  })),
  updateQuota: vi.fn(async () => ({ maxCpuPercent: 70 })),
}));

vi.mock("@/lib/services/scheduler", () => scheduler);
vi.mock("@/lib/events/emit", () => events);
vi.mock("@/lib/services/files", () => files);
vi.mock("@/lib/services/schema-history", () => schemaHistory);
vi.mock("@/lib/services/record-history", () => recordHistory);
vi.mock("@/lib/services/resources", () => resources);

describe("engineering module API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists, creates, and ticks scheduler tasks", async () => {
    const { GET, POST } = await import("@/app/api/scheduler/route");
    const listed = await GET(new Request("http://localhost/api/scheduler"));
    expect(listed.status).toBe(200);
    expect(scheduler.listScheduledTasks).toHaveBeenCalledWith("owner-eng");

    const created = await POST(
      new Request("http://localhost/api/scheduler", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: "nightly",
          cron: "0 2 * * *",
          jobKind: "heartbeat",
        }),
      }),
    );
    expect(created.status).toBe(201);

    const ticked = await POST(
      new Request("http://localhost/api/scheduler", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "tick" }),
      }),
    );
    expect(ticked.status).toBe(200);
    expect(scheduler.tickScheduledTasks).toHaveBeenCalled();
  });

  it("lists events and reads durable postgres-backed files", async () => {
    const eventsRoute = await import("@/app/api/events/route");
    const filesRoute = await import("@/app/api/files/route");
    const listed = await eventsRoute.GET(new Request("http://localhost/api/events"));
    expect(listed.status).toBe(200);

    const uploaded = await filesRoute.POST(
      new Request("http://localhost/api/files", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "upload",
          name: "catalog.csv",
          mimeType: "text/csv",
          contentBase64: Buffer.from("a,b\n1,2\n").toString("base64"),
        }),
      }),
    );
    expect(uploaded.status).toBe(201);

    const downloaded = await filesRoute.GET(new Request("http://localhost/api/files?id=f2"));
    expect(downloaded.status).toBe(200);
    const body = await downloaded.json();
    expect(body.file.source).toBe("postgres");
  });

  it("captures schema and record history", async () => {
    const schemaRoute = await import("@/app/api/database/schema-history/route");
    const recordRoute = await import("@/app/api/database/record-history/route");
    const snap = await schemaRoute.POST(
      new Request("http://localhost/api/database/schema-history", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "capture", label: "audit" }),
      }),
    );
    expect(snap.status).toBe(201);

    const revision = await recordRoute.POST(
      new Request("http://localhost/api/database/record-history", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "capture",
          entityType: "product",
          entityId: "p1",
          snapshot: { name: "Demo", price: 10 },
        }),
      }),
    );
    expect(revision.status).toBe(201);
  });

  it("returns resource snapshot and mutation score", async () => {
    const resourcesRoute = await import("@/app/api/system/resources/route");
    const mutationRoute = await import("@/app/api/qa/mutation/route");
    const snap = await resourcesRoute.GET(new Request("http://localhost/api/system/resources"));
    expect(snap.status).toBe(200);
    expect(resources.resourceSnapshot).toHaveBeenCalledWith("owner-eng");

    const mutated = await mutationRoute.GET(new Request("http://localhost/api/qa/mutation"));
    expect(mutated.status).toBe(200);
    const body = await mutated.json();
    expect(body.aggregateScore).toBeGreaterThan(0);
    expect(body.suites.drift.killed).toBeGreaterThan(0);
  });
});
