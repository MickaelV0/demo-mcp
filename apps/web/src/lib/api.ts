const API_BASE = import.meta.env.VITE_API_URL ?? "";
const KEY_STORAGE = "demo-mcp-api-key";

export function getApiKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function setApiKey(key: string): void {
  sessionStorage.setItem(KEY_STORAGE, key.trim());
}

export function clearApiKey(): void {
  sessionStorage.removeItem(KEY_STORAGE);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const key = getApiKey();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...init?.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data as { error?: string; message?: string }).message ||
        (data as { error?: string }).error ||
        res.statusText ||
        "request failed",
    ) as Error & { status: number; body: unknown };
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data as T;
}

export type Note = {
  id: string;
  type: string;
  title: string | null;
  description: string | null;
  body_md: string;
  raw_md: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  edges?: Array<{ from_id: string; to_id: string; kind: string }>;
};

export type LinkItem = {
  id: string;
  url: string;
  title: string | null;
  summary: string | null;
  needs_summary: boolean;
  tags: string[];
  created_at: string;
};

export const api = {
  /** Cheap probe with current key */
  probe: () => request<{ name: string }>("/api"),
  search: (q: string) =>
    request<{ results: unknown[]; vector: boolean; count: number; q: string }>(
      `/api/search?q=${encodeURIComponent(q)}`,
    ),
  listNotes: () => request<{ notes: Note[] }>("/api/notes"),
  getNote: (id: string) => request<{ note: Note }>(`/api/notes/${id}`),
  createNote: (markdown: string) =>
    request<{ note: Note }>("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "text/markdown" },
      body: markdown,
    }),
  listLinks: (needsSummary?: boolean) =>
    request<{ links: LinkItem[] }>(
      `/api/links${needsSummary ? "?needs_summary=1" : ""}`,
    ),
  createLink: (body: {
    url: string;
    title?: string;
    summary?: string;
    tags?: string[];
  }) =>
    request<{ link: LinkItem }>("/api/links", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  contributeSummary: (id: string, summary: string) =>
    request<{ link: LinkItem }>(`/api/links/${id}/summary`, {
      method: "PATCH",
      body: JSON.stringify({ summary }),
    }),
  listTags: () =>
    request<{
      tags: Array<{ name: string; total: number }>;
    }>("/api/tags"),
};
