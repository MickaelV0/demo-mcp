import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { api } from "../lib/api";

export function NoteDetailPage() {
  const { id } = useParams({ from: "/notes/$id" });
  const { data, isLoading, error } = useQuery({
    queryKey: ["note", id],
    queryFn: () => api.getNote(id),
  });
  const n = data?.note;

  return (
    <div>
      <p className="meta">
        <Link to="/notes">← notes</Link>
      </p>
      {isLoading && <p className="meta">loading…</p>}
      {error && <p className="err">{(error as Error).message}</p>}
      {n && (
        <>
          <div className="meta">
            {n.type} · {n.id}
          </div>
          <h1>{n.title || n.id}</h1>
          {n.description && <p className="lead">{n.description}</p>}
          <div className="tags">
            {n.tags.map((t) => (
              <span className="tag" key={t}>
                {t}
              </span>
            ))}
          </div>
          <h2>Body</h2>
          <div className="panel prose">{n.body_md}</div>
          {n.edges && n.edges.length > 0 && (
            <>
              <h2>Edges</h2>
              <ul>
                {n.edges.map((e, i) => (
                  <li key={i} className="meta">
                    {e.from_id} —{e.kind}→ {e.to_id}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h2>Raw OKF</h2>
          <pre>{n.raw_md}</pre>
        </>
      )}
    </div>
  );
}
