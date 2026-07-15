# demo-mcp

Public **shared memory** for the Silex talk *MCP + second cerveau*: anyone can contribute **OKF markdown notes** and **links** (optional human summary). Same brain via **web UI** and **MCP** (read + write).

> No authentication. Rate limit: **3 adds / min** and **3 modifications / min** per IP.

## What you can share

| Kind | Format | Rules |
|------|--------|--------|
| **Note** | Markdown + [Open Knowledge Format](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md) frontmatter | `type` required; optional `title`, `description`, `resource`, `tags`, `timestamp` |
| **Link** | URL ± title ± tags ± **summary** | Summary is **human-only** (never server-generated). List `needs_summary` to contribute. |

Notes are vectorized (when Workers AI + Vectorize are bound). Links are vectorized **only if** a summary is present.

## Monorepo

```
apps/api   Hono Worker — REST + MCP + D1 + (optional) Vectorize/AI
apps/web   TanStack Router + React Query — public UI R/W
packages/shared  OKF parser/validator + Zod schemas
```

## Quick start

```bash
bun install

# API (D1 local)
bun run dev:api
# → http://127.0.0.1:8787

# Web (proxies /api + /mcp to 8787)
bun run dev:web
# → http://127.0.0.1:5173
```

Apply local D1 migrations (first run / after schema change):

```bash
bun run db:migrate:local
```

### Example: publish a note

```bash
curl -s http://127.0.0.1:8787/api/notes \
  -H 'content-type: text/markdown' \
  --data-binary @- <<'MD'
---
type: Note
title: Hello shared memory
tags: [demo, mcp]
---

Body in markdown. Link [[other]] or [x](./other.md).
MD
```

### Example: link without summary

```bash
curl -s http://127.0.0.1:8787/api/links \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com","tags":["reading"]}'
```

### MCP

```bash
claude mcp add demo-mcp --url http://127.0.0.1:8787/mcp
```

`POST /mcp` JSON-RPC: `initialize`, `tools/list`, `tools/call`.

## REST map

| Method | Path | Bucket |
|--------|------|--------|
| GET | `/api/notes`, `/api/notes/:id` | — |
| POST | `/api/notes` (OKF MD) | **add** |
| PUT | `/api/notes/:id` | **mod** |
| POST | `/api/notes/:id/edges` | **add** |
| GET | `/api/links?needs_summary=1` | — |
| POST | `/api/links` | **add** |
| PATCH | `/api/links/:id/summary` | **mod** |
| GET | `/api/search?q=` | — |
| GET | `/api/tags` | — |
| POST | `/mcp` | tools write → same buckets |

## Production (Cloudflare)

1. Create D1: `wrangler d1 create demo-mcp` → set `database_id` in `apps/api/wrangler.toml`
2. Optional embeddings:
   - `wrangler vectorize create demo-mcp --dimensions=768 --metric=cosine`
   - Uncomment `[[vectorize]]` + `[ai]` in `wrangler.toml`
3. `cd apps/api && wrangler deploy`
4. Deploy `apps/web` to CF Pages (`bun run build` → `dist/`), set `VITE_API_URL` to the Worker URL

## Design notes

- **No auth** — open write for talk/demo; IP rate limits only.
- **OKF only** for notes — invalid frontmatter → 400.
- **Double surface** — web curation + MCP action, one Hono API.
- Context: Silex talk *MCP, plugins & second cerveau*.

## License

MIT
