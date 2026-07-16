import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env, Variables } from "./env";
import { requireApiKey } from "./middleware/auth";
import { clientIpFromRequest } from "./middleware/rate-limit";
import { notesRoutes } from "./routes/notes";
import { linksRoutes } from "./routes/links";
import { searchRoutes } from "./routes/search";
import { tagsRoutes } from "./routes/tags";
import { handleMcpRpc } from "./mcp/server";

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allowHeaders: ["Content-Type", "Accept", "Authorization", "X-API-Key"],
    exposeHeaders: [
      "Retry-After",
      "X-RateLimit-Remaining",
      "X-RateLimit-Bucket",
    ],
  }),
);

app.use("*", async (c, next) => {
  c.set("clientIp", clientIpFromRequest(c));
  await next();
});

// Public health (no secrets)
app.get("/health", (c) =>
  c.json({
    ok: true,
    auth: c.env.API_KEY ? "api_key" : "not_configured",
  }),
);

// Everything under /api and /mcp requires API key (POC private mode)
app.use("/api/*", requireApiKey());
app.use("/api", requireApiKey());
app.use("/mcp", requireApiKey());
app.use("/mcp/*", requireApiKey());
app.use("/.well-known/*", requireApiKey());

app.get("/api", (c) =>
  c.json({
    name: "demo-mcp",
    version: c.env.APP_RELEASE || "0.1.0",
    public_url: "https://demo-mcp.roxabi.dev",
    surfaces: {
      web: "https://demo-mcp.roxabi.dev/",
      rest: "/api/*",
      mcp: "POST /mcp",
    },
    rules: {
      auth: "api_key",
      write: "OKF markdown notes or http(s) links only",
      rate_limit: "3 add/min + 3 mod/min per IP",
      summary: "human-provided only",
    },
  }),
);

app.route("/api/notes", notesRoutes);
app.route("/api/links", linksRoutes);
app.route("/api/search", searchRoutes);
app.route("/api/tags", tagsRoutes);

app.post("/mcp", async (c) => {
  let body: { method: string; params?: Record<string, unknown>; id?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
      400,
    );
  }
  const result = await handleMcpRpc(
    c.env,
    body as {
      method: string;
      params?: Record<string, unknown>;
      id?: string | number | null;
    },
    c.get("clientIp"),
  );
  return c.json(result);
});

app.get("/mcp", (c) =>
  c.json({
    name: "demo-mcp",
    transport: "http-jsonrpc",
    endpoint: "POST /mcp",
    auth: "Authorization: Bearer <API_KEY> or X-API-Key",
    tools: 10,
  }),
);

app.get("/.well-known/mcp.json", (c) =>
  c.json({
    mcpServers: {
      "demo-mcp": {
        url: new URL("/mcp", c.req.url).toString(),
        transport: "http",
        headers: {
          Authorization: "Bearer <API_KEY>",
        },
      },
    },
  }),
);

export default app;
