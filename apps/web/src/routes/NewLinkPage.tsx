import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api } from "../lib/api";

export function NewLinkPage() {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [tags, setTags] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.createLink({
        url,
        title: title || undefined,
        summary: summary || undefined,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      navigate({ to: "/links" });
    } catch (ex) {
      const e = ex as Error & { body?: { error?: string; retry_after_sec?: number } };
      setErr(
        [e.body?.error || e.message, e.body?.retry_after_sec != null
          ? `retry ${e.body.retry_after_sec}s`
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
      <h1>Share a link</h1>
      <p className="lead">
        Summary is optional. If empty, others can contribute via the links list.
        Server never auto-generates summaries.
      </p>
      <form onSubmit={submit}>
        <label>URL *</label>
        <input
          required
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
        />
        <label>Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Summary (optional, human)</label>
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          style={{ minHeight: 100 }}
        />
        <label>Tags (comma-separated)</label>
        <input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="mcp, reading"
        />
        {err && <p className="err">{err}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Sharing…" : "Share link"}
        </button>
      </form>
    </div>
  );
}
