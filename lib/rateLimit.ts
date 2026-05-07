type RateLimitOptions = {
  key: string;
  limit: number;
  windowSeconds: number;
};

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  source: "upstash" | "memory";
};

const globalForRateLimit = globalThis as unknown as {
  tripilotRateLimitMemory?: Map<string, { count: number; resetAt: number }>;
};

const memoryStore =
  globalForRateLimit.tripilotRateLimitMemory ??
  (globalForRateLimit.tripilotRateLimitMemory = new Map());

function memoryRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const existing = memoryStore.get(key);

  if (!existing || existing.resetAt <= now) {
    memoryStore.set(key, {
      count: 1,
      resetAt: now + windowSeconds * 1000,
    });
    return { allowed: true, remaining: Math.max(0, limit - 1), source: "memory" };
  }

  existing.count += 1;
  memoryStore.set(key, existing);

  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    source: "memory",
  };
}

export async function rateLimit(
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const namespace = process.env.RATE_LIMIT_NAMESPACE || "tripilot";
  const key = `${namespace}:${options.key}`;
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const response = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, options.windowSeconds],
        ]),
      });

      if (response.ok) {
        const data = await response.json();
        const count = Number(data?.[0]?.result ?? data?.[0] ?? 0);

        return {
          allowed: count <= options.limit,
          remaining: Math.max(0, options.limit - count),
          source: "upstash",
        };
      }
    } catch (error) {
      console.warn("Upstash rate limit failed, using memory fallback:", error);
    }
  }

  return memoryRateLimit(options);
}
