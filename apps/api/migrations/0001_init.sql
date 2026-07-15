-- demo-mcp schema v1 — public shared memory (OKF notes + links)

CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT,
  description TEXT,
  resource TEXT,
  body_md TEXT NOT NULL,
  raw_md TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  timestamp TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  embedded_at TEXT,
  last_embedded_hash TEXT
);

CREATE INDEX notes_type_idx ON notes(type);
CREATE INDEX notes_updated_idx ON notes(updated_at);

CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE note_tags (
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);

CREATE TABLE edges (
  from_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'related',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (from_id, to_id, kind)
);

CREATE INDEX edges_to_idx ON edges(to_id);

CREATE TABLE links (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT,
  summary TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  embedded_at TEXT
);

CREATE INDEX links_needs_summary_idx ON links(summary) WHERE summary IS NULL;

CREATE TABLE link_tags (
  link_id TEXT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (link_id, tag_id)
);

-- FTS over notes
CREATE VIRTUAL TABLE notes_fts USING fts5(
  id UNINDEXED,
  title,
  description,
  body_md,
  type,
  content='notes',
  content_rowid='rowid'
);

CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
  INSERT INTO notes_fts(rowid, id, title, description, body_md, type)
  VALUES (new.rowid, new.id, new.title, new.description, new.body_md, new.type);
END;

CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
  INSERT INTO notes_fts(notes_fts, rowid, id, title, description, body_md, type)
  VALUES ('delete', old.rowid, old.id, old.title, old.description, old.body_md, old.type);
END;

CREATE TRIGGER notes_au AFTER UPDATE ON notes BEGIN
  INSERT INTO notes_fts(notes_fts, rowid, id, title, description, body_md, type)
  VALUES ('delete', old.rowid, old.id, old.title, old.description, old.body_md, old.type);
  INSERT INTO notes_fts(rowid, id, title, description, body_md, type)
  VALUES (new.rowid, new.id, new.title, new.description, new.body_md, new.type);
END;

-- FTS over link summaries (only when present)
CREATE VIRTUAL TABLE links_fts USING fts5(
  id UNINDEXED,
  title,
  summary,
  url,
  content='links',
  content_rowid='rowid'
);

CREATE TRIGGER links_ai AFTER INSERT ON links BEGIN
  INSERT INTO links_fts(rowid, id, title, summary, url)
  VALUES (new.rowid, new.id, new.title, new.summary, new.url);
END;

CREATE TRIGGER links_ad AFTER DELETE ON links BEGIN
  INSERT INTO links_fts(links_fts, rowid, id, title, summary, url)
  VALUES ('delete', old.rowid, old.id, old.title, old.summary, old.url);
END;

CREATE TRIGGER links_au AFTER UPDATE ON links BEGIN
  INSERT INTO links_fts(links_fts, rowid, id, title, summary, url)
  VALUES ('delete', old.rowid, old.id, old.title, old.summary, old.url);
  INSERT INTO links_fts(rowid, id, title, summary, url)
  VALUES (new.rowid, new.id, new.title, new.summary, new.url);
END;

-- Rate limit buckets (IP + action + window)
CREATE TABLE rate_buckets (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);
