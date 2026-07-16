import { Hono } from "hono";
import { CreateEdgeSchema, ListQuerySchema } from "@demo-mcp/shared";
import type { Env, Variables } from "../env";
import { rateLimit } from "../middleware/rate-limit";
import {
  createEdge,
  createNoteFromMarkdown,
  getNote,
  listNotes,
  updateNoteFromMarkdown,
} from "../services/notes";

export const notesRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

notesRoutes.get("/", async (c) => {
  const parsed = ListQuerySchema.safeParse({
    tag: c.req.query("tag"),
    type: c.req.query("type"),
    limit: c.req.query("limit"),
  });
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const notes = await listNotes(c.env.DB, {
    tag: parsed.data.tag,
    type: parsed.data.type,
    limit: parsed.data.limit,
  });
  return c.json({ notes });
});

notesRoutes.get("/:id", async (c) => {
  const note = await getNote(c.env.DB, c.req.param("id"));
  if (!note) return c.json({ error: "not_found" }, 404);
  return c.json({ note });
});

notesRoutes.post("/", rateLimit("add"), async (c) => {
  const ct = c.req.header("content-type") || "";
  let raw: string;
  if (ct.includes("application/json")) {
    const body = await c.req.json<{ markdown?: string; raw?: string }>();
    raw = body.markdown ?? body.raw ?? "";
  } else {
    raw = await c.req.text();
  }
  const result = await createNoteFromMarkdown(c.env, raw);
  if (!result.ok) {
    return c.json(
      { error: result.error, details: result.details },
      result.status as 400,
    );
  }
  return c.json({ note: result.note }, 201);
});

notesRoutes.put("/:id", rateLimit("mod"), async (c) => {
  const ct = c.req.header("content-type") || "";
  let raw: string;
  if (ct.includes("application/json")) {
    const body = await c.req.json<{ markdown?: string; raw?: string }>();
    raw = body.markdown ?? body.raw ?? "";
  } else {
    raw = await c.req.text();
  }
  const result = await updateNoteFromMarkdown(c.env, c.req.param("id"), raw);
  if (!result.ok) {
    return c.json(
      { error: result.error, details: result.details },
      result.status as 400 | 404,
    );
  }
  return c.json({ note: result.note });
});

notesRoutes.post("/:id/edges", rateLimit("add"), async (c) => {
  const body = await c.req.json();
  const parsed = CreateEdgeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "validation", details: parsed.error.flatten() }, 400);
  }
  const result = await createEdge(
    c.env.DB,
    c.req.param("id"),
    parsed.data.to_id,
    parsed.data.kind,
  );
  if (!result.ok) {
    return c.json({ error: result.error }, result.status as 404);
  }
  return c.json({ ok: true }, 201);
});
