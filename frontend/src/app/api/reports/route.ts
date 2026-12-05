import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { generateReport, listReportRuns, type ReportFormat, type ReportKind } from "@/lib/services/reports";

const bodySchema = z.object({
  kind: z.enum(["sales", "products", "customers", "orders", "audit"]),
  format: z.enum(["json", "csv", "xlsx", "pdf"]).default("json"),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const runs = await listReportRuns(ownerId);
    return success({ runs });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    const report = await generateReport(ownerId, body.kind as ReportKind, body.format as ReportFormat);
    if (body.format === "json") {
      return success({
        run: report.run,
        data: JSON.parse(Buffer.from(report.body).toString("utf8")),
      });
    }
    return new Response(Buffer.from(report.body), {
      status: 200,
      headers: {
        "content-type": report.contentType,
        "content-disposition": `attachment; filename="${report.fileName}"`,
        "x-neurocart-report-id": report.run.id,
        "x-neurocart-checksum": report.run.checksum ?? "",
      },
    });
  });
}
