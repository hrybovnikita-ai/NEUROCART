import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { inventoryTransaction } from "@/lib/services/transaction";

function serializationConflict() {
  return new Prisma.PrismaClientKnownRequestError("serialization failure", {
    code: "P2034",
    clientVersion: "test",
  });
}

describe("inventoryTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses serializable isolation and returns successful work", async () => {
    prismaMock.$transaction.mockImplementation(async (work) => work({}));

    await expect(inventoryTransaction(async () => "done")).resolves.toBe("done");
    expect(prismaMock.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it("retries Prisma serialization conflicts before succeeding", async () => {
    prismaMock.$transaction
      .mockRejectedValueOnce(serializationConflict())
      .mockImplementation(async (work) => work({}));

    await expect(inventoryTransaction(async () => ({ ok: true }))).resolves.toEqual({ ok: true });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(2);
  });

  it("returns concurrent_change after repeated conflicts", async () => {
    prismaMock.$transaction.mockRejectedValue(serializationConflict());

    await expect(inventoryTransaction(async () => null)).rejects.toMatchObject({
      status: 409,
      code: "concurrent_change",
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(3);
  });

  it("rethrows non-serialization database errors", async () => {
    const other = new Prisma.PrismaClientKnownRequestError("unique constraint", {
      code: "P2002",
      clientVersion: "test",
    });
    prismaMock.$transaction.mockRejectedValue(other);

    await expect(inventoryTransaction(async () => null)).rejects.toBe(other);
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });
});