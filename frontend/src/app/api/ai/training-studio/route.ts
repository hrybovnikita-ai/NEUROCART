import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { listTrainingExperiments, runTrainingStudio } from "@/lib/services/training-studio";

const bodySchema = z.object({
  modelKey: z.enum(["recommendations", "churn"]),
  epochs: z.number().int().min(5).max(200).optional(),
  samples: z.number().int().min(100).max(5000).optional(),
  name: z.string().trim().max(120).optional(),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const experiments = await listTrainingExperiments(ownerId);
    return success({
      experiments: experiments.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    const result = await runTrainingStudio(ownerId, body);
    return success(
      {
        experiment: {
          ...result.experiment,
          createdAt: result.experiment.createdAt.toISOString(),
          updatedAt: result.experiment.updatedAt.toISOString(),
        },
        result: result.result,
      },
      201,
    );
  });
}
