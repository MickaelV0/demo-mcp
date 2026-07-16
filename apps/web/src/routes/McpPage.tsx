import { getApiKey } from "../lib/api";

export function McpPage() {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://demo-mcp.roxabi.dev";
  // Same-origin in prod (Worker assets). Dev: Vite proxies /mcp → API.
  const apiBase = (import.meta.env.VITE_API_URL as string | undefined) || origin;
  const mcpUrl = `${apiBase.replace(/\/$/, "")}/mcp`;
  const keyHint = getApiKey() ? "<your-api-key>" : "<API_KEY>";

  return (
    <div>
      <h1>MCP</h1>
      <p className="lead">
        Same memory as the web UI. Tools for read <em>and</em> write.{" "}
        <strong>API key required</strong> on every request. Rate limit: 3 adds +
        3 mods per minute per IP.
      </p>

      <h2>Connect (HTTP + header)</h2>
      <pre>{`# Many clients support custom headers for remote MCP:
# Authorization: Bearer ${keyHint}

curl -s ${mcpUrl} \\
  -H 'content-type: application/json' \\
  -H 'Authorization: Bearer ${keyHint}' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`}</pre>

      <h2>JSON-RPC</h2>
      <pre>{`curl -s ${mcpUrl} -H 'content-type: application/json' \\
  -H 'Authorization: Bearer ${keyHint}' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`}</pre>

      <h2>Tools</h2>
      <ul className="meta">
        <li>memory_search</li>
        <li>memory_list_notes / memory_get_note</li>
        <li>memory_add_note / memory_update_note (OKF MD)</li>
        <li>memory_link_notes</li>
        <li>memory_add_link / memory_list_links / memory_contribute_summary</li>
        <li>memory_list_tags</li>
      </ul>
    </div>
  );
}
