import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

type ErrorTrackingContext = {
  source: "client" | "api" | "stripe" | "ai" | "server";
  userId?: number | string | null;
  tripId?: number | string | null;
  path?: string | null;
  stack?: string | null;
  metadata?: unknown;
};

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;

  try {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
}

function getErrorStack(error: unknown, fallback?: string | null) {
  if (fallback) return fallback;
  if (error instanceof Error) return error.stack || null;
  return null;
}

export async function captureAppError(
  error: unknown,
  {
    source,
    userId,
    tripId,
    path,
    stack,
    metadata,
  }: ErrorTrackingContext
) {
  const message = getErrorMessage(error);

  console.error(`[${source}] ${message}`, error);

  try {
    await prisma.appErrorLog.create({
      data: {
        source,
        message: message.slice(0, 1000),
        stack: getErrorStack(error, stack)?.slice(0, 5000),
        userId: userId ? Number(userId) : null,
        tripId: tripId ? Number(tripId) : null,
        path: path?.slice(0, 500),
        metadata: toJson(metadata),
      },
    });
  } catch (loggingError) {
    console.warn("Could not persist app error log:", loggingError);
  }
}
