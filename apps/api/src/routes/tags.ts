import { Hono } from "hono";
import type { Env, Variables } from "../env";

export const tagsRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

tagsRoutes.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT t.name,
       (SELECT COUNT(*) FROM note_tags nt WHERE nt.tag_id = t.id) AS note_count,
       (SELECT COUNT(*) FROM link_tags lt WHERE lt.tag_id = t.id) AS link_count
     FROM tags t
     ORDER BY t.name`,
  ).all<{ name: string; note_count: number; link_count: number }>();

  return c.json({
    tags: (results ?? []).map((t) => ({
      name: t.name,
      note_count: t.note_count,
      link_count: t.link_count,
      total: t.note_count + t.link_count,
    })),
  });
});
