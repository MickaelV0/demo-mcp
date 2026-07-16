import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { RATE_LIMIT } from "@demo-mcp/shared";
import type { Env, Variables } from "../env";

export type RateBucket = "add" | "mod";

/**
 * Fixed-window rate limit: 3 add/min and 3 mod/min per IP (D1-backed).
 */
export async function checkRateLimit(
  db: D1Database,
  ip: string,
  bucket: RateBucket,
): Promise<
  | { ok: true; remaining: number }
  | { ok: false; retry_after_sec: number; limit: number }
> {
  const limit =
    bucket === "add" ? RATE_LIMIT.addPerMinute : RATE_LIMIT.modPerMinute;
  const windowSec = RATE_LIMIT.windowSec;
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSec);
  const key = `${ip}:${bucket}:${windowStart}`;

  const row = await db
    .prepare("SELECT count, window_start FROM rate_buckets WHERE key = ?")
    .bind(key)
    .first<{ count: number; window_start: number }>();

  if (!row) {
    await db
      .prepare(
        "INSERT INTO rate_buckets (key, count, window_start) VALUES (?, 1, ?)",
      )
      .bind(key, windowStart)
      .run();
    // opportunistic cleanup of old windows
    await db
      .prepare("DELETE FROM rate_buckets WHERE window_start < ?")
      .bind(windowStart - windowSec * 5)
      .run();
    return { ok: true, remaining: limit - 1 };
  }

  if (row.count >= limit) {
    const retry = windowStart + windowSec - now;
    return { ok: false, retry_after_sec: Math.max(1, retry), limit };
  }

  await db
    .prepare("UPDATE rate_buckets SET count = count + 1 WHERE key = ?")
    .bind(key)
    .run();

  return { ok: true, remaining: limit - row.count - 1 };
}

/**
 * Built with createMiddleware, not a bare async fn: a handwritten
 * `(c: Context<...>, next) => …` carries no path generic, so Hono cannot thread
 * `/:id` through it and every handler behind this middleware degrades
 * `c.req.param("id")` to `string | undefined`.
 */
export function rateLimit(bucket: RateBucket) {
  return createMiddleware<{ Bindings: Env; Variables: Variables }>(async (c, next) => {
    const ip = c.get("clientIp") || "unknown";
    const result = await checkRateLimit(c.env.DB, ip, bucket);
    if (!result.ok) {
      c.header("Retry-After", String(result.retry_after_sec));
      return c.json(
        {
          error: "rate_limit",
          bucket,
          limit: result.limit,
          window_sec: RATE_LIMIT.windowSec,
          retry_after_sec: result.retry_after_sec,
        },
        429,
      );
    }
    c.header("X-RateLimit-Remaining", String(result.remaining));
    c.header("X-RateLimit-Bucket", bucket);
    await next();
  });
}

export function clientIpFromRequest(c: Context): string {
  return (
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    "127.0.0.1"
  );
}
