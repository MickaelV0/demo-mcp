import type { Context, Next } from "hono";
import type { Env, Variables } from "../env";

/**
 * POC auth: single shared API key.
 * Accepts:
 *   Authorization: Bearer <key>
 *   X-API-Key: <key>
 *
 * Key lives in Worker secret API_KEY (wrangler secret put) — never in git.
 */
export function extractApiKey(c: Context): string | null {
  const x = c.req.header("x-api-key")?.trim();
  if (x) return x;
  const auth = c.req.header("authorization");
  if (!auth) return null;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

/** Constant-time string compare (length leak ok for POC). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}

export function requireApiKey() {
  return async (
    c: Context<{ Bindings: Env; Variables: Variables }>,
    next: Next,
  ) => {
    const expected = c.env.API_KEY;
    if (!expected) {
      return c.json(
        {
          error: "auth_not_configured",
          message: "API_KEY secret missing on Worker",
        },
        503,
      );
    }
    const provided = extractApiKey(c);
    if (!provided || !safeEqual(provided, expected)) {
      return c.json(
        {
          error: "unauthorized",
          message: "Missing or invalid API key (Authorization: Bearer … or X-API-Key)",
        },
        401,
      );
    }
    await next();
  };
}
