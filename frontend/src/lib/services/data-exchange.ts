import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/audit";
import { summarizeCsvText } from "@/lib/duckdb-analytics";
import { buildSimpleXlsx } from "@/lib/excel";
import { upsertProductEmbedding } from "@/lib/embeddings";
import { prisma } from "@/lib/prisma";
import { cacheInvalidateTags } from "@/lib/cache";
import { dispatchWebhookEvent } from "@/lib/services/webhooks";

const productImportRowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().min(1).max(64),
  category: z.string().trim().min(1).max(80).default("Uncategorized"),
  price: z.coerce.number().finite().nonnegative(),
  stock: z.coerce.number().int().nonnegative().default(0),
  description: z.string().trim().max(2000).optional(),
});

function escapeCsv(value: string | number | boolean | null | undefined) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export async function exportProductsJson(ownerId: string) {
  const products = await prisma.product.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 5_000,
  });
  return {
    format: "json" as const,
    count: products.length,
    items: products.map((product) => ({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: Number(product.price),
      stock: product.stock,
      description: product.description,
      isActive: product.isActive,
    })),
  };
}

export async function exportProductsCsv(ownerId: string) {
  const payload = await exportProductsJson(ownerId);
  const header = ["name", "sku", "category", "price", "stock", "description", "isActive"];
  const lines = [
    header.join(","),
    ...payload.items.map((item) =>
      [
        escapeCsv(item.name),
        escapeCsv(item.sku),
        escapeCsv(item.category),
        escapeCsv(item.price),
        escapeCsv(item.stock),
        escapeCsv(item.description ?? ""),
        escapeCsv(item.isActive),
      ].join(","),
    ),
  ];
  return { format: "csv" as const, count: payload.count, csv: `${lines.join("\n")}\n` };
}

export async function importProductsJson(
  ownerId: string,
  rows: unknown[],
  meta?: { ipAddress?: string | null; userAgent?: string | null },
) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiError(400, "invalid_import", "Provide at least one product row.");
  }
  if (rows.length > 500) {
    throw new ApiError(400, "invalid_import", "Import is limited to 500 rows per request.");
  }

  const parsed = rows.map((row, index) => {
    const result = productImportRowSchema.safeParse(row);
    if (!result.success) {
      throw new ApiError(400, "invalid_import", `Row ${index + 1} is invalid.`);
    }
    return result.data;
  });

  const created = await prisma.$transaction(async (tx) => {
    const out = [];
    for (const row of parsed) {
      const product = await tx.product.upsert({
        where: { ownerId_sku: { ownerId, sku: row.sku } },
        create: {
          ownerId,
          name: row.name,
          sku: row.sku,
          category: row.category,
          price: new Prisma.Decimal(row.price),
          stock: row.stock,
          description: row.description,
        },
        update: {
          name: row.name,
          category: row.category,
          price: new Prisma.Decimal(row.price),
          stock: row.stock,
          description: row.description,
        },
      });
      out.push(product);
    }
    return out;
  });

  for (const product of created) {
    await upsertProductEmbedding(ownerId, product);
  }

  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "products.import",
    resource: "Product",
    metadata: { count: created.length, format: "json" },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });
  await cacheInvalidateTags(["search", ownerId]);
  void dispatchWebhookEvent(ownerId, "product.created", { imported: created.length });

  return { imported: created.length };
}

export async function importProductsCsv(
  ownerId: string,
  csv: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null },
) {
  const summary = summarizeCsvText(csv);
  if (summary.rows === 0) throw new ApiError(400, "invalid_import", "CSV has no data rows.");
  const lines = csv.split(/\r?\n/).filter((line) => line.trim());
  const headers = summary.headers.map((value) => value.toLowerCase());
  const required = ["name", "sku", "price"];
  for (const key of required) {
    if (!headers.includes(key)) {
      throw new ApiError(400, "invalid_import", `CSV is missing required column "${key}".`);
    }
  }
  const rows = lines.slice(1).map((line) => {
    const cols = splitCsvLine(line);
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = cols[index] ?? "";
    });
    return record;
  });
  const result = await importProductsJson(ownerId, rows, meta);
  return { ...result, csvSummary: summary };
}

function splitCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  values.push(current.trim());
  return values;
}

/** Excel-compatible TSV export (open in Excel without extra dependencies). */
export async function exportProductsExcelTsv(ownerId: string) {
  const payload = await exportProductsJson(ownerId);
  const header = ["name", "sku", "category", "price", "stock", "description", "isActive"];
  const lines = [
    header.join("\t"),
    ...payload.items.map((item) =>
      [item.name, item.sku, item.category, item.price, item.stock, item.description ?? "", item.isActive]
        .map((value) => String(value).replaceAll("\t", " ").replaceAll("\n", " "))
        .join("\t"),
    ),
  ];
  return { format: "tsv" as const, count: payload.count, tsv: `${lines.join("\n")}\n` };
}

/** True OOXML .xlsx export built without paid APIs. */
export async function exportProductsXlsx(ownerId: string) {
  const payload = await exportProductsJson(ownerId);
  const header = ["name", "sku", "category", "price", "stock", "description", "isActive"];
  const rows = [
    header,
    ...payload.items.map((item) => [
      item.name,
      item.sku,
      item.category,
      item.price,
      item.stock,
      item.description ?? "",
      item.isActive,
    ]),
  ];
  return {
    format: "xlsx" as const,
    count: payload.count,
    xlsx: buildSimpleXlsx("products", rows),
  };
}
