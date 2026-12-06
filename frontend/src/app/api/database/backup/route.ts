import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  createLogicalBackup,
  listBackupFiles,
  listBackupRecords,
  planBackupRestore,
  verifyLatestBackup,
} from "@/lib/services/backup-center";

const bodySchema = z.object({
  action: z.enum(["create", "verify", "restore-plan"]).default("create"),
  fileName: z.string().trim().min(1).max(240).optional(),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const [records, files] = await Promise.all([
      listBackupRecords(ownerId),
      listBackupFiles(),
    ]);
    return success({ records, files });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    if (body.action === "verify") {
      return success(await verifyLatestBackup(ownerId));
    }
    if (body.action === "restore-plan") {
      if (!body.fileName) throw new ApiError(400, "invalid_request", "fileName is required for restore-plan.");
      return success(await planBackupRestore(ownerId, body.fileName));
    }
    return success(await createLogicalBackup(ownerId), 201);
  });
}
