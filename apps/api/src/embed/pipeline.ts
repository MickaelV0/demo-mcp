import type { Env } from "../env";

/** Chunk markdown for embedding (~rough char windows). */
export function chunkText(text: string, size = 1500, overlap = 200): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];
  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    chunks.push(clean.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

export async function embedText(
  env: Env,
  text: string,
): Promise<number[] | null> {
  if (!env.AI) return null;
  const model = env.EMBED_MODEL || "@cf/baai/bge-base-en-v1.5";
  const res = (await env.AI.run(model as keyof AiModels, {
    text: [text.slice(0, 8000)],
  })) as { data?: number[][] };
  const vec = res?.data?.[0];
  return vec ?? null;
}

export async function embedNote(env: Env, noteId: string): Promise<void> {
  if (!env.AI || !env.VECTORIZE) return;

  const row = await env.DB.prepare(
    "SELECT id, title, description, body_md, type, content_hash FROM notes WHERE id = ?",
  )
    .bind(noteId)
    .first<{
      id: string;
      title: string | null;
      description: string | null;
      body_md: string;
      type: string;
      content_hash: string;
    }>();
  if (!row) return;

  const prefix = [row.title, row.description].filter(Boolean).join("\n");
  const chunks = chunkText(`${prefix}\n\n${row.body_md}`);

  // delete old vectors for this note (best-effort by id prefix pattern)
  const ids = chunks.map((_, i) => `note:${noteId}:${i}`);
  try {
    await env.VECTORIZE.deleteByIds(ids);
  } catch {
    /* ok */
  }

  const vectors = [];
  for (let i = 0; i < chunks.length; i++) {
    const values = await embedText(env, chunks[i]!);
    if (!values) continue;
    vectors.push({
      id: `note:${noteId}:${i}`,
      values,
      metadata: {
        type: "note",
        id: noteId,
        chunk: i,
        note_type: row.type,
        title: row.title ?? "",
      },
    });
  }
  if (vectors.length) {
    await env.VECTORIZE.upsert(vectors);
  }

  await env.DB.prepare(
    "UPDATE notes SET embedded_at = ?, last_embedded_hash = ? WHERE id = ?",
  )
    .bind(new Date().toISOString(), row.content_hash, noteId)
    .run();
}

export async function embedLink(env: Env, linkId: string): Promise<void> {
  if (!env.AI || !env.VECTORIZE) return;

  const row = await env.DB.prepare(
    "SELECT id, url, title, summary FROM links WHERE id = ?",
  )
    .bind(linkId)
    .first<{
      id: string;
      url: string;
      title: string | null;
      summary: string | null;
    }>();
  if (!row || !row.summary) return;

  const text = [row.title, row.url, row.summary].filter(Boolean).join("\n");
  const values = await embedText(env, text);
  if (!values) return;

  const vid = `link:${linkId}:0`;
  try {
    await env.VECTORIZE.deleteByIds([vid]);
  } catch {
    /* ok */
  }
  await env.VECTORIZE.upsert([
    {
      id: vid,
      values,
      metadata: {
        type: "link",
        id: linkId,
        chunk: 0,
        title: row.title ?? "",
        url: row.url,
      },
    },
  ]);

  await env.DB.prepare("UPDATE links SET embedded_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), linkId)
    .run();
}
