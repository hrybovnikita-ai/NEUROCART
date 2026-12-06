import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import type { PaginationQuery } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";
import { captureRecordRevision } from "@/lib/services/record-history";
import { offset, pagination } from "./pagination";

export async function listCustomers(ownerId: string, query: PaginationQuery) {
  const where: Prisma.CustomerWhereInput = {
    ownerId,
    ...(query.q ? {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
        { company: { contains: query.q, mode: "insensitive" } },
      ],
    } : {}),
  };
  const [data, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: offset(query.page, query.limit),
      take: query.limit,
    }),
    prisma.customer.count({ where }),
  ]);
  return { data, pagination: pagination(query.page, query.limit, total) };
}

export async function createCustomer(
  ownerId: string,
  input: Omit<Prisma.CustomerUncheckedCreateInput, "ownerId">
) {
  const customer = await prisma.customer.create({ data: { ...input, ownerId } });
  await captureRecordRevision({
    ownerId,
    entityType: "customer",
    entityId: customer.id,
    action: "create",
    snapshot: customer as unknown as Prisma.InputJsonValue,
  }).catch(() => undefined);
  return customer;
}

export async function getCustomer(ownerId: string, id: string) {
  const customer = await prisma.customer.findFirst({ where: { id, ownerId } });
  if (!customer) throw new ApiError(404, "not_found", "Customer was not found.");
  return customer;
}

export async function updateCustomer(
  ownerId: string,
  id: string,
  input: Prisma.CustomerUpdateInput
) {
  const result = await prisma.customer.updateMany({
    where: { id, ownerId },
    data: input,
  });
  if (result.count === 0) throw new ApiError(404, "not_found", "Customer was not found.");
  const customer = await getCustomer(ownerId, id);
  await captureRecordRevision({
    ownerId,
    entityType: "customer",
    entityId: id,
    action: "update",
    snapshot: customer as unknown as Prisma.InputJsonValue,
  }).catch(() => undefined);
  return customer;
}

export async function deleteCustomer(ownerId: string, id: string) {
  const result = await prisma.customer.deleteMany({ where: { id, ownerId } });
  if (result.count === 0) throw new ApiError(404, "not_found", "Customer was not found.");
  return { deleted: true };
}
