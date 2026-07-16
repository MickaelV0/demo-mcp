import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { api } from "../lib/api";

export function HomePage() {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const search = useQuery({
    queryKey: ["search", submitted],
    queryFn: () => api.search(submitted),
    enabled: submitted.length > 0,
  });
  const tags = useQuery({ queryKey: ["tags"], queryFn: () => api.listTags() });

  return (
    <div>
      <h1>Shared memory (private POC)</h1>
      <p className="lead">
        API-key protected. Notes are{" "}
        <strong>Open Knowledge Format (OKF)</strong> markdown. Links are URLs
        with optional <em>human</em> summaries. Same brain via web + MCP.
      </p>

      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(q.trim());
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search notes & link summaries…"
        />
        <button type="submit">Search</button>
      </form>

      {search.isFetching && <p className="meta">searching…</p>}
      {search.isError && (
        <p className="err">{(search.error as Error).message}</p>
      )}
      {search.data && !search.isError && (
        <div className="grid">
          <p className="meta">
            {search.data.count ?? search.data.results?.length} hits
            {search.data.vector ? " · vector on" : " · FTS only"}
          </p>
          {(search.data.results as Array<Record<string, unknown>>).map(
            (r, i) => (
              <div className="card" key={i}>
                <span className="pill">{String(r.kind)}</span>{" "}
                {r.kind === "note" ? (
                  <Link to="/notes/$id" params={{ id: String(r.id) }}>
                    <strong>{String(r.title || r.id)}</strong>
                  </Link>
                ) : (
                  <a href={String(r.url)} target="_blank" rel="noreferrer">
                    <strong>{String(r.title || r.url)}</strong>
                  </a>
                )}
                {r.description || r.summary ? (
                  <p className="lead" style={{ margin: "0.4rem 0 0" }}>
                    {String(r.description || r.summary)}
                  </p>
                ) : null}
              </div>
            ),
          )}
        </div>
      )}

      <h2>Quick links</h2>
      <div className="row">
        <Link className="btn" to="/notes/new">
          Add OKF note
        </Link>
        <Link className="btn" to="/links/new">
          Share link
        </Link>
        <Link className="btn" to="/links">
          Links needing summary
        </Link>
      </div>

      <h2>Tags</h2>
      <div className="tags">
        {(tags.data?.tags ?? []).map((t) => (
          <span className="tag" key={t.name}>
            {t.name} · {t.total}
          </span>
        ))}
        {!tags.data?.tags?.length && (
          <span className="meta">No tags yet — add a note.</span>
        )}
      </div>
    </div>
  );
}
