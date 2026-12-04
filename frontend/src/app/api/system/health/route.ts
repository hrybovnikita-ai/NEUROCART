import { connection } from "next/server";
import { success } from "@/lib/api/http";
import { getSystemHealth } from "@/lib/services/health";

export async function GET() {
  await connection();
  return success(await getSystemHealth());
}
