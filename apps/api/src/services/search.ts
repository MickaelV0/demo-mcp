import type { Env } from "../env";
import { tagsForLink, tagsForNote } from "./tags";
import { embedText } from "../embed/pipeline";

function sanitizeFts(q: string): string {
  // FTS5 simple query: strip special chars, join with OR for multi-token
  const tokens = q
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);
  if (!tokens.length) return q.replace(/"/g, "");
  return tokens.map((t) => `"${t}"*`).join(" OR ");
}

export async function hybridSearch(
  env: Env,
  q: string,
  opts: { limit?: number; type?: string; tag?: string } = {},
) {
  const limit = opts.limit ?? 20;
  const fts = sanitizeFts(q);

  // Keyword notes
  let noteSql = `
    SELECT n.id, n.type, n.title, n.description, n.created_at, n.updated_at,
           bm25(notes_fts) AS score, 'note' AS kind
    FROM notes_fts
    JOIN notes n ON n.id = notes_fts.id
    WHERE notes_fts MATCH ?
  `;
  const noteBinds: unknown[] = [fts];
  if (opts.type) {
    noteSql += " AND n.type = ?";
    noteBinds.push(opts.type);
  }
  if (opts.tag) {
    noteSql += ` AND EXISTS (
      SELECT 1 FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
      WHERE nt.note_id = n.id AND t.name = ?
    )`;
    noteBinds.push(opts.tag.toLowerCase());
  }
  noteSql += " ORDER BY score LIMIT ?";
  noteBinds.push(limit);

  // Keyword links (with summary preferably)
  let linkSql = `
    SELECT l.id, l.url, l.title, l.summary, l.created_at, l.updated_at,
           bm25(links_fts) AS score, 'link' AS kind
    FROM links_fts
    JOIN links l ON l.id = links_fts.id
    WHERE links_fts MATCH ?
  `;
  const linkBinds: unknown[] = [fts];
  if (opts.tag) {
    linkSql += ` AND EXISTS (
      SELECT 1 FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
      WHERE lt.link_id = l.id AND t.name = ?
    )`;
    linkBinds.push(opts.tag.toLowerCase());
  }
  linkSql += " ORDER BY score LIMIT ?";
  linkBinds.push(limit);

  let noteHits: Record<string, unknown>[] = [];
  let linkHits: Record<string, unknown>[] = [];

  try {
    const nr = await env.DB.prepare(noteSql).bind(...noteBinds).all();
    noteHits = (nr.results ?? []) as Record<string, unknown>[];
  } catch {
    // FTS empty index or bad query
    noteHits = [];
  }
  try {
    const lr = await env.DB.prepare(linkSql).bind(...linkBinds).all();
    linkHits = (lr.results ?? []) as Record<string, unknown>[];
  } catch {
    linkHits = [];
  }

  // Vector search when available
  let vectorHits: { id: string; kind: string; score: number }[] = [];
  if (env.VECTORIZE && env.AI) {
    try {
      const vec = await embedText(env, q);
      if (vec) {
        const res = await env.VECTORIZE.query(vec, {
          topK: limit,
          returnMetadata: "all",
        });
        vectorHits = (res.matches ?? []).map((m) => {
          const meta = (m.metadata ?? {}) as Record<string, string>;
          return {
            id: meta.id || String(m.id).split(":")[1] || String(m.id),
            kind: meta.type || "note",
            score: m.score ?? 0,
          };
        });
      }
    } catch {
      vectorHits = [];
    }
  }

  // Merge RRF-ish
  const scores = new Map<string, { kind: string; score: number; payload: Record<string, unknown> }>();

  noteHits.forEach((h, i) => {
    const key = `note:${h.id}`;
    scores.set(key, {
      kind: "note",
      score: 1 / (60 + i) + (typeof h.score === "number" ? Math.abs(1 / (h.score as number + 1e-6)) * 0.01 : 0),
      payload: h,
    });
  });
  linkHits.forEach((h, i) => {
    const key = `link:${h.id}`;
    scores.set(key, {
      kind: "link",
      score: 1 / (60 + i),
      payload: h,
    });
  });
  vectorHits.forEach((h, i) => {
    const key = `${h.kind}:${h.id}`;
    const prev = scores.get(key);
    const add = 1 / (60 + i) + h.score * 0.1;
    if (prev) prev.score += add;
    else scores.set(key, { kind: h.kind, score: add, payload: { id: h.id } });
  });

  const ranked = [...scores.entries()]
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, limit);

  const results = [];
  for (const [, item] of ranked) {
    if (item.kind === "note") {
      const id = String(item.payload.id);
      const row = await env.DB.prepare(
        "SELECT id, type, title, description, created_at, updated_at FROM notes WHERE id = ?",
      )
        .bind(id)
        .first();
      if (row) {
        results.push({
          kind: "note",
          score: item.score,
          ...row,
          tags: await tagsForNote(env.DB, id),
        });
      }
    } else {
      const id = String(item.payload.id);
      const row = await env.DB.prepare(
        "SELECT id, url, title, summary, created_at, updated_at FROM links WHERE id = ?",
      )
        .bind(id)
        .first();
      if (row) {
        results.push({
          kind: "link",
          score: item.score,
          ...row,
          tags: await tagsForLink(env.DB, id),
        });
      }
    }
  }

  return {
    q,
    count: results.length,
    vector: Boolean(env.VECTORIZE && env.AI),
    results,
  };
}
