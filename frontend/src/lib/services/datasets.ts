import { Prisma, type DatasetStatus } from "@prisma/client";
import type { PaginationQuery } from "@/lib/api/schemas";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { offset, pagination } from "./pagination";

type DatasetListQuery = PaginationQuery & { status?: DatasetStatus };

export async function listDatasets(ownerId: string, query: DatasetListQuery) {
  const where: Prisma.DatasetWhereInput = {
    ownerId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}),
  };
  const [data, total] = await prisma.$transaction([
    prisma.dataset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: offset(query.page, query.limit),
      take: query.limit,
    }),
    prisma.dataset.count({ where }),
  ]);
  return { data, pagination: pagination(query.page, query.limit, total) };
}

export function createDataset(
  ownerId: string,
  input: Omit<Prisma.DatasetUncheckedCreateInput, "ownerId">
) {
  return prisma.dataset.create({ data: { ...input, ownerId } });
}

export async function getDataset(ownerId: string, id: string) {
  const dataset = await prisma.dataset.findFirst({ where: { id, ownerId } });
  if (!dataset) throw new ApiError(404, "not_found", "Dataset was not found.");
  return dataset;
}

export async function updateDataset(
  ownerId: string,
  id: string,
  input: Prisma.DatasetUpdateInput
) {
  const result = await prisma.dataset.updateMany({
    where: { id, ownerId },
    data: input,
  });
  if (result.count === 0) throw new ApiError(404, "not_found", "Dataset was not found.");
  return getDataset(ownerId, id);
}

export async function deleteDataset(ownerId: string, id: string) {
  const result = await prisma.dataset.deleteMany({ where: { id, ownerId } });
  if (result.count === 0) throw new ApiError(404, "not_found", "Dataset was not found.");
  return { deleted: true };
}
