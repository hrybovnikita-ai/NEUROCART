import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/audit";
import { buildSimpleXlsx } from "@/lib/excel";
import { buildSimplePdf } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { dispatchWebhookEvent } from "@/lib/services/webhooks";

export type ReportKind = "sales" | "products" | "customers" | "orders" | "audit";
export type ReportFormat = "json" | "csv" | "xlsx" | "pdf";

async function collectReportRows(ownerId: string, kind: ReportKind) {
  switch (kind) {
    case "products": {
      const rows = await prisma.product.findMany({
        where: { ownerId },
        orderBy: { createdAt: "desc" },
        take: 5_000,
      });
      return {
        headers: ["name", "sku", "category", "price", "stock", "isActive"],
        rows: rows.map((row) => [
          row.name,
          row.sku,
          row.category,
          Number(row.price),
          row.stock,
          row.isActive,
        ]),
        summary: { count: rows.length, inventoryUnits: rows.reduce((sum, row) => sum + row.stock, 0) },
      };
    }
    case "customers": {
      const rows = await prisma.customer.findMany({
        where: { ownerId },
        orderBy: { createdAt: "desc" },
        take: 5_000,
        include: { _count: { select: { orders: true } } },
      });
      return {
        headers: ["name", "email", "company", "phone", "orders"],
        rows: rows.map((row) => [row.name, row.email ?? "", row.company ?? "", row.phone ?? "", row._count.orders]),
        summary: { count: rows.length },
      };
    }
    case "orders": {
      const rows = await prisma.order.findMany({
        where: { ownerId },
        orderBy: { orderedAt: "desc" },
        take: 5_000,
        include: { customer: { select: { name: true } } },
      });
      return {
        headers: ["orderNumber", "customer", "status", "total", "currency", "orderedAt"],
        rows: rows.map((row) => [
          row.orderNumber,
          row.customer.name,
          row.status,
          Number(row.total),
          row.currency,
          row.orderedAt.toISOString(),
        ]),
        summary: {
          count: rows.length,
          revenue: rows.reduce((sum, row) => sum + Number(row.total), 0),
        },
      };
    }
    case "audit": {
      const rows = await prisma.auditLog.findMany({
        where: { ownerId },
        orderBy: { createdAt: "desc" },
        take: 2_000,
      });
      return {
        headers: ["action", "resource", "resourceId", "actorId", "createdAt"],
        rows: rows.map((row) => [
          row.action,
          row.resource,
          row.resourceId ?? "",
          row.actorId ?? "",
          row.createdAt.toISOString(),
        ]),
        summary: { count: rows.length },
      };
    }
    case "sales":
    default: {
      const rows = await prisma.order.findMany({
        where: { ownerId },
        orderBy: { orderedAt: "desc" },
        take: 5_000,
        select: { orderedAt: true, total: true, status: true, currency: true },
      });
      const byDay = new Map<string, { orders: number; revenue: number }>();
      for (const row of rows) {
        const day = row.orderedAt.toISOString().slice(0, 10);
        const bucket = byDay.get(day) ?? { orders: 0, revenue: 0 };
        bucket.orders += 1;
        bucket.revenue += Number(row.total);
        byDay.set(day, bucket);
      }
      const series = [...byDay.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([day, value]) => [day, value.orders, Number(value.revenue.toFixed(2))]);
      return {
        headers: ["day", "orders", "revenue"],
        rows: series,
        summary: {
          count: rows.length,
          revenue: rows.reduce((sum, row) => sum + Number(row.total), 0),
          days: series.length,
        },
      };
    }
  }
}

function toCsv(headers: string[], rows: Array<Array<string | number | boolean>>) {
  const escape = (value: string | number | boolean) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${[headers.join(","), ...rows.map((row) => row.map(escape).join(","))].join("\n")}\n`;
}

export async function generateReport(
  ownerId: string,
  kind: ReportKind,
  format: ReportFormat,
) {
  const collected = await collectReportRows(ownerId, kind);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  let body: Uint8Array | string;
  let contentType: string;
  let fileName: string;

  if (format === "json") {
    const payload = JSON.stringify(
      { kind, generatedAt: new Date().toISOString(), summary: collected.summary, headers: collected.headers, rows: collected.rows },
      null,
      2,
    );
    body = payload;
    contentType = "application/json; charset=utf-8";
    fileName = `neurocart-${kind}-${stamp}.json`;
  } else if (format === "csv") {
    body = toCsv(collected.headers, collected.rows);
    contentType = "text/csv; charset=utf-8";
    fileName = `neurocart-${kind}-${stamp}.csv`;
  } else if (format === "xlsx") {
    body = buildSimpleXlsx(kind, [collected.headers, ...collected.rows]);
    contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    fileName = `neurocart-${kind}-${stamp}.xlsx`;
  } else if (format === "pdf") {
    body = buildSimplePdf({
      title: `NEUROCART ${kind.toUpperCase()} Report`,
      subtitle: `Rows: ${collected.rows.length}`,
      lines: [
        JSON.stringify(collected.summary),
        "",
        collected.headers.join(" | "),
        ...collected.rows.slice(0, 40).map((row) => row.join(" | ")),
      ],
    });
    contentType = "application/pdf";
    fileName = `neurocart-${kind}-${stamp}.pdf`;
  } else {
    throw new ApiError(400, "invalid_format", "Unsupported report format.");
  }

  const bytes = typeof body === "string" ? Buffer.from(body, "utf8") : Buffer.from(body);
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const definition = await prisma.reportDefinition.create({
    data: {
      ownerId,
      name: `${kind} ${format}`.toUpperCase(),
      kind,
      format,
      parameters: { summary: collected.summary } as Prisma.InputJsonValue,
      updatedAt: new Date(),
    },
  });
  const run = await prisma.reportRun.create({
    data: {
      ownerId,
      definitionId: definition.id,
      kind,
      format,
      status: "succeeded",
      rowCount: collected.rows.length,
      byteSize: bytes.byteLength,
      checksum,
      fileName,
      summary: collected.summary as Prisma.InputJsonValue,
    },
  });

  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "report.generate",
    resource: "ReportRun",
    resourceId: run.id,
    metadata: { kind, format, rowCount: collected.rows.length },
  });
  void dispatchWebhookEvent(ownerId, "report.generated", {
    reportId: run.id,
    kind,
    format,
    rowCount: collected.rows.length,
  });

  return {
    run: {
      id: run.id,
      kind,
      format,
      rowCount: collected.rows.length,
      byteSize: bytes.byteLength,
      checksum,
      fileName,
      summary: collected.summary,
      createdAt: run.createdAt.toISOString(),
    },
    contentType,
    fileName,
    body: bytes,
  };
}

export async function listReportRuns(ownerId: string) {
  const runs = await prisma.reportRun.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return runs.map((run) => ({
    id: run.id,
    kind: run.kind,
    format: run.format,
    status: run.status,
    rowCount: run.rowCount,
    byteSize: run.byteSize,
    fileName: run.fileName,
    checksum: run.checksum,
    summary: run.summary,
    createdAt: run.createdAt.toISOString(),
  }));
}
