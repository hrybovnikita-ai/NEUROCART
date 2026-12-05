import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { importProductsCsv, importProductsJson } from "@/lib/services/data-exchange";

const bodySchema = z.discriminatedUnion("format", [
  z.object({
    format: z.literal("json"),
    resource: z.literal("products").default("products"),
    rows: z.array(z.record(z.string(), z.unknown())),
  }),
  z.object({
    format: z.literal("csv"),
    resource: z.literal("products").default("products"),
    csv: z.string().min(1).max(1_000_000),
  }),
]);

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for"),
      userAgent: request.headers.get("user-agent"),
    };
    const result =
      body.format === "csv"
        ? await importProductsCsv(ownerId, body.csv, meta)
        : await importProductsJson(ownerId, body.rows, meta);
    return success(result, 201);
  });
}
