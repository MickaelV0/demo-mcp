import { Hono } from "hono";
import {
  ContributeSummarySchema,
  CreateLinkSchema,
  ListQuerySchema,
} from "@demo-mcp/shared";
import type { Env, Variables } from "../env";
import { rateLimit } from "../middleware/rate-limit";
import {
  contributeSummary,
  createLink,
  getLink,
  listLinks,
} from "../services/links";

export const linksRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

linksRoutes.get("/", async (c) => {
  const needs = c.req.query("needs_summary");
  const parsed = ListQuerySchema.safeParse({
    tag: c.req.query("tag"),
    limit: c.req.query("limit"),
  });
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const links = await listLinks(c.env.DB, {
    needs_summary: needs === "1" || needs === "true",
    tag: parsed.data.tag,
    limit: parsed.data.limit,
  });
  return c.json({ links });
});

linksRoutes.get("/:id", async (c) => {
  const link = await getLink(c.env.DB, c.req.param("id"));
  if (!link) return c.json({ error: "not_found" }, 404);
  return c.json({ link });
});

linksRoutes.post("/", rateLimit("add"), async (c) => {
  const body = await c.req.json();
  const parsed = CreateLinkSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const result = await createLink(c.env, parsed.data);
  if (!result.ok) {
    return c.json({ error: result.error, id: result.id }, result.status as 409);
  }
  return c.json({ link: result.link }, 201);
});

linksRoutes.patch("/:id/summary", rateLimit("mod"), async (c) => {
  const body = await c.req.json();
  const parsed = ContributeSummarySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const result = await contributeSummary(
    c.env,
    c.req.param("id"),
    parsed.data.summary,
  );
  if (!result.ok) {
    return c.json({ error: result.error }, result.status as 404);
  }
  return c.json({ link: result.link });
});
