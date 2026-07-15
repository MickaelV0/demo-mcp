import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api } from "../lib/api";

const TEMPLATE = `---
type: Note
title: My shared note
description: One-line summary for search
tags: [demo, mcp]
timestamp: ${new Date().toISOString()}
---

## Context

Write free-form markdown here.

## Links

- Related: [[other-note-id]]
`;

export function NewNotePage() {
  const [md, setMd] = useState(TEMPLATE);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { note } = await api.createNote(md);
      navigate({ to: "/notes/$id", params: { id: note.id } });
    } catch (ex) {
      const e = ex as Error & { body?: { error?: string; details?: string[]; retry_after_sec?: number } };
      const details = e.body?.details?.join("; ");
      setErr(
        [e.body?.error || e.message, details, e.body?.retry_after_sec != null
          ? `retry in ${e.body.retry_after_sec}s`
          : null]
          .filter(Boolean)
          .join(" — "),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>New OKF note</h1>
      <p className="lead">
        Frontmatter must follow Open Knowledge Format. <code>type</code> is
        required. No auth — rate limit 3 adds / minute / IP.
      </p>
      <form onSubmit={submit}>
        <label htmlFor="md">Markdown (OKF)</label>
        <textarea id="md" value={md} onChange={(e) => setMd(e.target.value)} />
        {err && <p className="err">{err}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Publishing…" : "Publish note"}
        </button>
      </form>
    </div>
  );
}
