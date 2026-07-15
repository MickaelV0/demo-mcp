import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { api } from "../lib/api";

export function LinksPage() {
  const [onlyNeeds, setOnlyNeeds] = useState(true);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["links", onlyNeeds],
    queryFn: () => api.listLinks(onlyNeeds),
  });

  const contrib = useMutation({
    mutationFn: ({ id, summary }: { id: string; summary: string }) =>
      api.contributeSummary(id, summary),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["links"] }),
  });

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Links</h1>
        <Link className="btn" to="/links/new">
          + Link
        </Link>
      </div>
      <label className="row" style={{ gap: "0.4rem" }}>
        <input
          type="checkbox"
          checked={onlyNeeds}
          onChange={(e) => setOnlyNeeds(e.target.checked)}
          style={{ width: "auto", margin: 0 }}
        />
        Only links without summary (contribute)
      </label>

      {isLoading && <p className="meta">loading…</p>}
      {error && <p className="err">{(error as Error).message}</p>}

      <div className="grid" style={{ marginTop: "1rem" }}>
        {(data?.links ?? []).map((l) => (
          <LinkCard
            key={l.id}
            link={l}
            onContribute={(summary) =>
              contrib.mutateAsync({ id: l.id, summary })
            }
          />
        ))}
        {!isLoading && !data?.links?.length && (
          <p className="meta">No links in this filter.</p>
        )}
      </div>
    </div>
  );
}

function LinkCard({
  link,
  onContribute,
}: {
  link: {
    id: string;
    url: string;
    title: string | null;
    summary: string | null;
    needs_summary: boolean;
    tags: string[];
  };
  onContribute: (s: string) => Promise<unknown>;
}) {
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="card">
      <div className="meta">{link.id}</div>
      <h3>
        <a href={link.url} target="_blank" rel="noreferrer">
          {link.title || link.url}
        </a>
      </h3>
      <div className="meta">{link.url}</div>
      {link.summary ? (
        <p className="lead">{link.summary}</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              await onContribute(summary);
              setSummary("");
            } catch (ex) {
              setErr((ex as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>Contribute summary (human only)</label>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            style={{ minHeight: 80 }}
            placeholder="What is this link about?"
          />
          {err && <p className="err">{err}</p>}
          <button type="submit" disabled={busy || !summary.trim()}>
            Save summary
          </button>
        </form>
      )}
      <div className="tags">
        {link.tags.map((t) => (
          <span className="tag" key={t}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
