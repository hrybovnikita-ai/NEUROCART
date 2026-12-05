import { describe, it, expect, vi } from "vitest";
const db = vi.hoisted(() => ({ backgroundJob: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/queue", () => ({ enqueueBullJob: vi.fn(), ensureBullWorker: vi.fn(), registerBullHandler: vi.fn() }));
import { processJob, registerJobHandler } from "@/lib/jobs";

describe("durable job claims", () => {
  it("does not execute a job another worker has already claimed", async () => {
    const handler = vi.fn(); registerJobHandler("test", handler);
    db.backgroundJob.findUnique.mockResolvedValue({ id: "job", kind: "test", ownerId: "owner", status: "QUEUED", attempts: 0 });
    db.backgroundJob.updateMany.mockResolvedValue({ count: 0 });
    await processJob("job");
    expect(handler).not.toHaveBeenCalled();
    expect(db.backgroundJob.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "job", status: { in: ["QUEUED", "FAILED"] }, attempts: 0 } }));
  });
  it("executes the real handler and persists the result after a successful claim", async () => {
    const handler = vi.fn().mockResolvedValue({ version: "v1" }); registerJobHandler("test", handler);
    db.backgroundJob.findUnique.mockResolvedValue({ id: "job2", kind: "test", ownerId: "owner", status: "QUEUED", attempts: 0 });
    db.backgroundJob.updateMany.mockResolvedValue({ count: 1 });
    await processJob("job2");
    expect(handler).toHaveBeenCalledOnce();
    expect(db.backgroundJob.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "SUCCEEDED", result: { version: "v1" } }) }));
  });
});
