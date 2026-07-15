import { Hono } from "hono";
import { SearchQuerySchema } from "@demo-mcp/shared";
import type { Env, Variables } from "../env";
import { hybridSearch } from "../services/search";

export const searchRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

searchRoutes.get("/", async (c) => {
  const parsed = SearchQuerySchema.safeParse({
    q: c.req.query("q"),
    limit: c.req.query("limit"),
    type: c.req.query("type"),
    tag: c.req.query("tag"),
  });
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const result = await hybridSearch(c.env, parsed.data.q, {
    limit: parsed.data.limit,
    type: parsed.data.type,
    tag: parsed.data.tag,
  });
  return c.json(result);
});
