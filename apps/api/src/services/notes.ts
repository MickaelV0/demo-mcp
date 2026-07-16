import {
  clampListLimit,
  extractNoteLinks,
  parseOkfDocument,
  slugifyTitle,
  type ParsedOkf,
} from "@demo-mcp/shared";
import { newId, sha256Hex } from "./id";
import { setNoteTags, tagsForNote } from "./tags";
import type { Env } from "../env";
import { embedNote } from "../embed/pipeline";

type NoteRow = {
  id: string;
  type: string;
  title: string | null;
  description: string | null;
  resource: string | null;
  body_md: string;
  raw_md: string;
  content_hash: string;
  timestamp: string | null;
  created_at: string;
  updated_at: string;
  embedded_at: string | null;
};

export async function listNotes(
  db: D1Database,
  opts: { tag?: string; type?: string; limit?: number } = {},
) {
  const limit = clampListLimit(opts.limit);
  let sql = `SELECT n.* FROM notes n`;
  const binds: unknown[] = [];
  const where: string[] = [];

  if (opts.tag) {
    sql += ` JOIN note_tags nt ON nt.note_id = n.id JOIN tags t ON t.id = nt.tag_id`;
    where.push("t.name = ?");
    binds.push(opts.tag.toLowerCase());
  }
  if (opts.type) {
    where.push("n.type = ?");
    binds.push(opts.type);
  }
  if (where.length) sql += ` WHERE ${where.join(" AND ")}`;
  sql += ` ORDER BY n.updated_at DESC LIMIT ?`;
  binds.push(limit);

  const { results } = await db
    .prepare(sql)
    .bind(...binds)
    .all<NoteRow>();

  const notes = [];
  for (const row of results ?? []) {
    const tags = await tagsForNote(db, row.id);
    notes.push(toNoteDto(row, tags));
  }
  return notes;
}

export async function getNote(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT * FROM notes WHERE id = ?")
    .bind(id)
    .first<NoteRow>();
  if (!row) return null;
  const tags = await tagsForNote(db, id);
  const { results: edges } = await db
    .prepare(
      "SELECT from_id, to_id, kind, created_at FROM edges WHERE from_id = ? OR to_id = ?",
    )
    .bind(id, id)
    .all();
  return { ...toNoteDto(row, tags), edges: edges ?? [] };
}

export async function createNoteFromMarkdown(
  env: Env,
  raw: string,
  preferredId?: string,
): Promise<
  | { ok: true; note: ReturnType<typeof toNoteDto> }
  | { ok: false; error: string; details?: string[]; status: number }
> {
  const parsed = parseOkfDocument(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      details: parsed.details,
      status: 400,
    };
  }
  return upsertNote(env, parsed.data, preferredId, false);
}

export async function updateNoteFromMarkdown(
  env: Env,
  id: string,
  raw: string,
): Promise<
  | { ok: true; note: ReturnType<typeof toNoteDto> }
  | { ok: false; error: string; details?: string[]; status: number }
> {
  const existing = await env.DB.prepare("SELECT id FROM notes WHERE id = ?")
    .bind(id)
    .first();
  if (!existing) {
    return { ok: false, error: "Note not found", status: 404 };
  }
  const parsed = parseOkfDocument(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      details: parsed.details,
      status: 400,
    };
  }
  return upsertNote(env, parsed.data, id, true);
}

async function upsertNote(
  env: Env,
  data: ParsedOkf,
  preferredId: string | undefined,
  isUpdate: boolean,
) {
  const fm = data.frontmatter;
  const contentHash = await sha256Hex(data.raw);
  const id =
    preferredId ||
    slugifyTitle(fm.title || fm.type) + "-" + newId().slice(-6);

  if (!isUpdate) {
    const clash = await env.DB.prepare("SELECT id FROM notes WHERE id = ?")
      .bind(id)
      .first();
    if (clash) {
      // retry unique
      const id2 = `${slugifyTitle(fm.title || fm.type)}-${newId().slice(-8)}`;
      return writeNote(env, id2, data, contentHash, false);
    }
  }

  return writeNote(env, id, data, contentHash, isUpdate);
}

async function writeNote(
  env: Env,
  id: string,
  data: ParsedOkf,
  contentHash: string,
  isUpdate: boolean,
) {
  const fm = data.frontmatter;
  const now = new Date().toISOString();

  if (isUpdate) {
    await env.DB.prepare(
      `UPDATE notes SET type=?, title=?, description=?, resource=?, body_md=?, raw_md=?,
       content_hash=?, timestamp=?, updated_at=?, embedded_at=NULL, last_embedded_hash=NULL
       WHERE id=?`,
    )
      .bind(
        fm.type,
        fm.title ?? null,
        fm.description ?? null,
        fm.resource ?? null,
        data.body,
        data.raw,
        contentHash,
        fm.timestamp ?? null,
        now,
        id,
      )
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO notes (id, type, title, description, resource, body_md, raw_md, content_hash, timestamp, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        fm.type,
        fm.title ?? null,
        fm.description ?? null,
        fm.resource ?? null,
        data.body,
        data.raw,
        contentHash,
        fm.timestamp ?? null,
        now,
        now,
      )
      .run();
  }

  await setNoteTags(env.DB, id, fm.tags ?? []);

  // edges from body links (only to existing notes for now)
  const targets = extractNoteLinks(data.body);
  for (const to of targets) {
    if (to === id) continue;
    const exists = await env.DB.prepare("SELECT id FROM notes WHERE id = ?")
      .bind(to)
      .first();
    if (exists) {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO edges (from_id, to_id, kind) VALUES (?, ?, 'related')",
      )
        .bind(id, to)
        .run();
    }
  }

  // best-effort embed
  try {
    await embedNote(env, id);
  } catch {
    // non-fatal without AI binding
  }

  const note = await getNote(env.DB, id);
  return { ok: true as const, note: note! };
}

export async function createEdge(
  db: D1Database,
  fromId: string,
  toId: string,
  kind: string,
) {
  const from = await db.prepare("SELECT id FROM notes WHERE id = ?").bind(fromId).first();
  if (!from) return { ok: false as const, error: "from note not found", status: 404 };
  // The target must exist too: edges.to_id has no FK, so an unchecked toId
  // inserts a dangling edge that getNote then surfaces. Matches the body-link
  // path in writeNote, which only links to existing notes.
  const to = await db.prepare("SELECT id FROM notes WHERE id = ?").bind(toId).first();
  if (!to) return { ok: false as const, error: "to note not found", status: 404 };
  await db
    .prepare(
      "INSERT OR IGNORE INTO edges (from_id, to_id, kind) VALUES (?, ?, ?)",
    )
    .bind(fromId, toId, kind)
    .run();
  return { ok: true as const };
}

function toNoteDto(row: NoteRow, tags: string[]) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    resource: row.resource,
    body_md: row.body_md,
    raw_md: row.raw_md,
    content_hash: row.content_hash,
    timestamp: row.timestamp,
    created_at: row.created_at,
    updated_at: row.updated_at,
    embedded_at: row.embedded_at,
    tags,
  };
}
