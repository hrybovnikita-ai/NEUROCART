import { Prisma } from "@prisma/client";
import { log } from "@/lib/logging";
import { prisma } from "@/lib/prisma";

const DEFAULT_CHECKLIST = "welcome,product,order,ai,settings";

function serialize(row: {
  completed: boolean;
  step: string;
  checklist: string;
  dismissedAt: Date | null;
}) {
  return {
    completed: row.completed,
    step: row.step,
    checklist: row.checklist.split(",").filter(Boolean),
    dismissedAt: row.dismissedAt?.toISOString() ?? null,
  };
}

function safeDefault() {
  return {
    completed: true,
    step: "welcome",
    checklist: [] as string[],
    dismissedAt: new Date().toISOString(),
  };
}

export async function getOnboarding(ownerId: string) {
  try {
    const existing = await prisma.onboardingState.findUnique({ where: { userId: ownerId } });
    if (existing) return serialize(existing);

    try {
      const created = await prisma.onboardingState.create({
        data: {
          userId: ownerId,
          checklist: DEFAULT_CHECKLIST,
          updatedAt: new Date(),
        },
      });
      return serialize(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const raced = await prisma.onboardingState.findUnique({ where: { userId: ownerId } });
        if (raced) return serialize(raced);
      }
      throw error;
    }
  } catch (error) {
    log.error("onboarding_get_failed", {
      ownerId,
      message: error instanceof Error ? error.message : String(error),
    });
    // Never take down the dashboard/tour shell for a missing table or stale client.
    return safeDefault();
  }
}

export async function updateOnboarding(
  ownerId: string,
  input: { step?: string; completed?: boolean; checklist?: string[]; dismiss?: boolean },
) {
  try {
    const row = await prisma.onboardingState.upsert({
      where: { userId: ownerId },
      create: {
        userId: ownerId,
        step: input.step ?? "welcome",
        completed: input.completed ?? Boolean(input.dismiss),
        checklist: input.checklist?.join(",") ?? DEFAULT_CHECKLIST,
        dismissedAt: input.dismiss ? new Date() : null,
        updatedAt: new Date(),
      },
      update: {
        ...(input.step !== undefined ? { step: input.step } : {}),
        ...(input.completed !== undefined ? { completed: input.completed } : {}),
        ...(input.checklist !== undefined ? { checklist: input.checklist.join(",") } : {}),
        ...(input.dismiss ? { dismissedAt: new Date(), completed: true } : {}),
      },
    });
    return serialize(row);
  } catch (error) {
    log.error("onboarding_update_failed", {
      ownerId,
      message: error instanceof Error ? error.message : String(error),
    });
    return safeDefault();
  }
}
