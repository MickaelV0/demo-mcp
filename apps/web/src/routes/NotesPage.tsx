import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { api } from "../lib/api";

export function NotesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["notes"],
    queryFn: () => api.listNotes(),
  });

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Notes</h1>
        <Link className="btn" to="/notes/new">
          + OKF note
        </Link>
      </div>
      {isLoading && <p className="meta">loading…</p>}
      {error && <p className="err">{(error as Error).message}</p>}
      <div className="grid">
        {(data?.notes ?? []).map((n) => (
          <div className="card" key={n.id}>
            <div className="meta">
              {n.type} · {n.id}
            </div>
            <h3>
              <Link to="/notes/$id" params={{ id: n.id }}>
                {n.title || n.id}
              </Link>
            </h3>
            {n.description && <p className="lead">{n.description}</p>}
            <div className="tags">
              {n.tags.map((t) => (
                <span className="tag" key={t}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
        {!isLoading && !data?.notes?.length && (
          <p className="meta">No notes yet.</p>
        )}
      </div>
    </div>
  );
}
