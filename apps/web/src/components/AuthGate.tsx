import { useState, type ReactNode } from "react";
import { api, clearApiKey, getApiKey, setApiKey } from "../lib/api";

/**
 * POC gate: single shared API key in sessionStorage.
 * No accounts, no OAuth — just private demo access.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [key, setKey] = useState(() => getApiKey());
  const [input, setInput] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [authed, setAuthed] = useState(() => Boolean(getApiKey()));

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setApiKey(input);
    try {
      await api.probe();
      setKey(getApiKey());
      setAuthed(true);
      setInput("");
    } catch (ex) {
      clearApiKey();
      setAuthed(false);
      setErr((ex as Error).message || "Invalid key");
    } finally {
      setBusy(false);
    }
  }

  function lock() {
    clearApiKey();
    setKey("");
    setAuthed(false);
  }

  if (!authed || !key) {
    return (
      <div className="panel" style={{ maxWidth: 420, margin: "2rem auto" }}>
        <h1 style={{ fontSize: "1.25rem" }}>Private demo</h1>
        <p className="lead">
          Enter the shared API key. Stored in <code>sessionStorage</code> only
          (cleared when the tab closes).
        </p>
        <form onSubmit={unlock}>
          <label htmlFor="key">API key</label>
          <input
            id="key"
            type="password"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="••••••••"
            required
          />
          {err && <p className="err">{err}</p>}
          <button type="submit" disabled={busy || !input.trim()}>
            {busy ? "Checking…" : "Unlock"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="row" style={{ justifyContent: "flex-end", marginBottom: "0.5rem" }}>
        <span className="meta">authenticated · API key</span>
        <button type="button" onClick={lock} style={{ fontSize: "0.75rem", padding: "0.3rem 0.6rem" }}>
          Lock
        </button>
      </div>
      {children}
    </>
  );
}
