import { withAuthenticatedUser, readJson, success, ApiError } from "@/lib/api/http";
import { studioModule, dataImportSchema, modelActionSchema, pricingActionSchema, inventoryInputSchema } from "@/lib/studio-schema";
import { studioDatasets, importStudioData, studioModels, modelAction, pricingData, pricingAction, inventoryData, controlData } from "@/lib/services/studio";

type Context = { params: Promise<{ module: string }> };
export function GET(request: Request, context: Context) {
  return withAuthenticatedUser(request, async ownerId => {
    const studioTarget = studioModule.parse((await context.params).module);
    switch (studioTarget) {
      case "data": return success(await studioDatasets(ownerId));
      case "models": return success(await studioModels(ownerId));
      case "pricing": return success(await pricingData(ownerId));
      case "inventory": return success(await inventoryData(ownerId));
      case "control": return success(await controlData(ownerId));
    }
  });
}
export function POST(request: Request, context: Context) {
  return withAuthenticatedUser(request, async ownerId => {
    const studioTarget = studioModule.parse((await context.params).module);
    switch (studioTarget) {
      case "data": return success(await importStudioData(ownerId, await readJson(request, dataImportSchema)), 201);
      case "models": return success(await modelAction(ownerId, await readJson(request, modelActionSchema)));
      case "pricing": return success(await pricingAction(ownerId, await readJson(request, pricingActionSchema)));
      case "inventory": { const input = await readJson(request, inventoryInputSchema); return success(await inventoryData(ownerId, input.leadDays, input.notify)); }
      default: throw new ApiError(405, "method_not_allowed", "This module is read-only.");
    }
  });
}
