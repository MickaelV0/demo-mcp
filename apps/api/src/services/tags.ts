export async function ensureTags(
  db: D1Database,
  names: string[],
): Promise<number[]> {
  const ids: number[] = [];
  for (const raw of names) {
    const name = raw.toLowerCase().trim();
    if (!name) continue;
    await db
      .prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)")
      .bind(name)
      .run();
    const row = await db
      .prepare("SELECT id FROM tags WHERE name = ?")
      .bind(name)
      .first<{ id: number }>();
    if (row) ids.push(row.id);
  }
  return ids;
}

export async function tagsForNote(
  db: D1Database,
  noteId: string,
): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT t.name FROM tags t
       JOIN note_tags nt ON nt.tag_id = t.id
       WHERE nt.note_id = ?
       ORDER BY t.name`,
    )
    .bind(noteId)
    .all<{ name: string }>();
  return (results ?? []).map((r) => r.name);
}

export async function tagsForLink(
  db: D1Database,
  linkId: string,
): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT t.name FROM tags t
       JOIN link_tags lt ON lt.tag_id = t.id
       WHERE lt.link_id = ?
       ORDER BY t.name`,
    )
    .bind(linkId)
    .all<{ name: string }>();
  return (results ?? []).map((r) => r.name);
}

export async function setNoteTags(
  db: D1Database,
  noteId: string,
  tagNames: string[],
): Promise<void> {
  await db.prepare("DELETE FROM note_tags WHERE note_id = ?").bind(noteId).run();
  const ids = await ensureTags(db, tagNames);
  for (const id of ids) {
    await db
      .prepare("INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)")
      .bind(noteId, id)
      .run();
  }
}

export async function setLinkTags(
  db: D1Database,
  linkId: string,
  tagNames: string[],
): Promise<void> {
  await db.prepare("DELETE FROM link_tags WHERE link_id = ?").bind(linkId).run();
  const ids = await ensureTags(db, tagNames);
  for (const id of ids) {
    await db
      .prepare("INSERT OR IGNORE INTO link_tags (link_id, tag_id) VALUES (?, ?)")
      .bind(linkId, id)
      .run();
  }
}
