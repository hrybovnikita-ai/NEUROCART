import { success, withAuthenticatedUser } from "@/lib/api/http";
import { runFraudDetection } from "@/lib/services/fraud";

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await runFraudDetection(ownerId)));
}
