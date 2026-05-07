import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

type AiUsageInput = {
  endpoint: string;
  model?: string;
  source: "ai" | "fallback" | "cache";
  userId?: number | string | null;
  tripId?: number | string | null;
  usage?: unknown;
  durationMs?: number;
  status: string;
  errorMessage?: string;
  metadata?: unknown;
};

function asInt(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number) : null;
}

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;

  try {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

function extractUsage(usage: any) {
  const promptTokens = asInt(usage?.input_tokens ?? usage?.prompt_tokens);
  const responseTokens = asInt(
    usage?.output_tokens ?? usage?.completion_tokens
  );
  const totalTokens = asInt(
    usage?.total_tokens ??
      ((promptTokens || 0) > 0 || (responseTokens || 0) > 0
        ? (promptTokens || 0) + (responseTokens || 0)
        : null)
  );

  return { promptTokens, responseTokens, totalTokens };
}

function calculateCostUsd(promptTokens: number | null, responseTokens: number | null) {
  const inputCostPerMillion = Number(process.env.OPENAI_INPUT_COST_PER_1M || 0);
  const outputCostPerMillion = Number(process.env.OPENAI_OUTPUT_COST_PER_1M || 0);

  if (!inputCostPerMillion && !outputCostPerMillion) return null;

  return (
    ((promptTokens || 0) / 1_000_000) * inputCostPerMillion +
    ((responseTokens || 0) / 1_000_000) * outputCostPerMillion
  );
}

export async function logAiUsage({
  endpoint,
  model,
  source,
  userId,
  tripId,
  usage,
  durationMs,
  status,
  errorMessage,
  metadata,
}: AiUsageInput) {
  const { promptTokens, responseTokens, totalTokens } = extractUsage(usage);

  try {
    await prisma.aiUsageLog.create({
      data: {
        endpoint,
        model,
        source,
        userId: userId ? Number(userId) : null,
        tripId: tripId ? Number(tripId) : null,
        promptTokens,
        responseTokens,
        totalTokens,
        costUsd: calculateCostUsd(promptTokens, responseTokens),
        durationMs: durationMs ? Math.round(durationMs) : null,
        status,
        errorMessage: errorMessage?.slice(0, 500),
        metadata: toJson(metadata),
      },
    });
  } catch (error) {
    console.warn("Could not persist AI usage log:", error);
  }
}
