import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import type { PaginationQuery } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";
import { captureRecordRevision } from "@/lib/services/record-history";
import { offset, pagination } from "./pagination";

type ProductListQuery = PaginationQuery & {
  category?: string;
  isActive?: boolean;
};

export async function listProducts(ownerId: string, query: ProductListQuery) {
  const where: Prisma.ProductWhereInput = {
    ownerId,
    ...(query.category ? { category: query.category } : {}),
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.q ? {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { sku: { contains: query.q, mode: "insensitive" } },
        { category: { contains: query.q, mode: "insensitive" } },
      ],
    } : {}),
  };
  const [data, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: offset(query.page, query.limit),
      take: query.limit,
    }),
    prisma.product.count({ where }),
  ]);
  return { data, pagination: pagination(query.page, query.limit, total) };
}

export async function createProduct(
  ownerId: string,
  input: Omit<Prisma.ProductUncheckedCreateInput, "ownerId">
) {
  const product = await prisma.product.create({ data: { ...input, ownerId } });
  await captureRecordRevision({
    ownerId,
    entityType: "product",
    entityId: product.id,
    action: "create",
    snapshot: product as unknown as Prisma.InputJsonValue,
  }).catch(() => undefined);
  return product;
}

export async function getProduct(ownerId: string, id: string) {
  const product = await prisma.product.findFirst({ where: { id, ownerId } });
  if (!product) throw new ApiError(404, "not_found", "Product was not found.");
  return product;
}

export async function updateProduct(
  ownerId: string,
  id: string,
  input: Prisma.ProductUpdateInput
) {
  const result = await prisma.product.updateMany({
    where: { id, ownerId },
    data: input,
  });
  if (result.count === 0) throw new ApiError(404, "not_found", "Product was not found.");
  const product = await getProduct(ownerId, id);
  await captureRecordRevision({
    ownerId,
    entityType: "product",
    entityId: id,
    action: "update",
    snapshot: product as unknown as Prisma.InputJsonValue,
  }).catch(() => undefined);
  return product;
}

export async function deleteProduct(ownerId: string, id: string) {
  const product = await prisma.product.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });
  if (!product) throw new ApiError(404, "not_found", "Product was not found.");

  const referencedByOrders = await prisma.orderItem.count({
    where: { ownerId, productId: id },
  });
  if (referencedByOrders > 0) {
    throw new ApiError(409, "conflict", "This product is referenced by orders and cannot be deleted.");
  }

  await prisma.product.delete({ where: { ownerId_id: { ownerId, id } } });
  return { deleted: true };
}
