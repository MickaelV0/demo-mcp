import { clampListLimit, type CreateLinkInput } from "@demo-mcp/shared";
import { newId } from "./id";
import { setLinkTags, tagsForLink } from "./tags";
import type { Env } from "../env";
import { embedLink } from "../embed/pipeline";

type LinkRow = {
  id: string;
  url: string;
  title: string | null;
  summary: string | null;
  created_at: string;
  updated_at: string;
  embedded_at: string | null;
};

function toDto(row: LinkRow, tags: string[]) {
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    summary: row.summary,
    needs_summary: row.summary == null || row.summary === "",
    created_at: row.created_at,
    updated_at: row.updated_at,
    embedded_at: row.embedded_at,
    tags,
  };
}

export async function listLinks(
  db: D1Database,
  opts: { needs_summary?: boolean; tag?: string; limit?: number } = {},
) {
  const limit = clampListLimit(opts.limit);
  let sql = `SELECT l.* FROM links l`;
  const binds: unknown[] = [];
  const where: string[] = [];

  if (opts.tag) {
    sql += ` JOIN link_tags lt ON lt.link_id = l.id JOIN tags t ON t.id = lt.tag_id`;
    where.push("t.name = ?");
    binds.push(opts.tag.toLowerCase());
  }
  if (opts.needs_summary) {
    where.push("(l.summary IS NULL OR l.summary = '')");
  }
  if (where.length) sql += ` WHERE ${where.join(" AND ")}`;
  sql += ` ORDER BY l.created_at DESC LIMIT ?`;
  binds.push(limit);

  const { results } = await db
    .prepare(sql)
    .bind(...binds)
    .all<LinkRow>();

  const out = [];
  for (const row of results ?? []) {
    out.push(toDto(row, await tagsForLink(db, row.id)));
  }
  return out;
}

export async function getLink(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT * FROM links WHERE id = ?")
    .bind(id)
    .first<LinkRow>();
  if (!row) return null;
  return toDto(row, await tagsForLink(db, id));
}

export async function createLink(env: Env, input: CreateLinkInput) {
  const existing = await env.DB.prepare("SELECT id FROM links WHERE url = ?")
    .bind(input.url)
    .first<{ id: string }>();
  if (existing) {
    return { ok: false as const, error: "URL already exists", status: 409, id: existing.id };
  }

  const id = newId("lnk");
  const now = new Date().toISOString();
  const summary = input.summary?.trim() || null;

  await env.DB.prepare(
    `INSERT INTO links (id, url, title, summary, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, input.url, input.title ?? null, summary, now, now)
    .run();

  await setLinkTags(env.DB, id, input.tags ?? []);

  if (summary) {
    try {
      await embedLink(env, id);
    } catch {
      /* optional AI */
    }
  }

  const link = await getLink(env.DB, id);
  return { ok: true as const, link: link! };
}

export async function contributeSummary(
  env: Env,
  id: string,
  summary: string,
) {
  const row = await env.DB.prepare("SELECT * FROM links WHERE id = ?")
    .bind(id)
    .first<LinkRow>();
  if (!row) return { ok: false as const, error: "Link not found", status: 404 };

  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE links SET summary = ?, updated_at = ?, embedded_at = NULL WHERE id = ?`,
  )
    .bind(summary.trim(), now, id)
    .run();

  try {
    await embedLink(env, id);
  } catch {
    /* optional */
  }

  const link = await getLink(env.DB, id);
  return { ok: true as const, link: link! };
}
