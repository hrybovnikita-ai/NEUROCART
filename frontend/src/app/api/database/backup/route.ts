import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  createLogicalBackup,
  listBackupFiles,
  listBackupRecords,
  verifyLatestBackup,
} from "@/lib/services/backup-center";

const bodySchema = z.object({
  action: z.enum(["create", "verify"]).default("create"),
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
    return success(await createLogicalBackup(ownerId), 201);
  });
}
