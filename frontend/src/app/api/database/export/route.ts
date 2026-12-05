import { z } from "zod";
import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/audit";
import {
  exportProductsCsv,
  exportProductsExcelTsv,
  exportProductsJson,
  exportProductsXlsx,
} from "@/lib/services/data-exchange";

const querySchema = z.object({
  format: z.enum(["json", "csv", "tsv", "excel", "xlsx"]).default("json"),
  resource: z.enum(["products"]).default("products"),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, querySchema);
    const payload =
      query.format === "csv"
        ? await exportProductsCsv(ownerId)
        : query.format === "xlsx"
          ? await exportProductsXlsx(ownerId)
          : query.format === "tsv" || query.format === "excel"
            ? await exportProductsExcelTsv(ownerId)
            : await exportProductsJson(ownerId);

    await writeAuditLog({
      ownerId,
      actorId: ownerId,
      action: "database.export",
      resource: query.resource,
      metadata: { format: query.format, count: payload.count },
    });

    if ("csv" in payload) {
      return new Response(payload.csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="products.csv"',
          "cache-control": "no-store",
        },
      });
    }
    if ("tsv" in payload) {
      return new Response(payload.tsv, {
        status: 200,
        headers: {
          "content-type": "text/tab-separated-values; charset=utf-8",
          "content-disposition": 'attachment; filename="products.xls"',
          "cache-control": "no-store",
        },
      });
    }
    if ("xlsx" in payload) {
      return new Response(Uint8Array.from(payload.xlsx), {
        status: 200,
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": 'attachment; filename="products.xlsx"',
          "cache-control": "no-store",
        },
      });
    }
    return success(payload);
  });
}
