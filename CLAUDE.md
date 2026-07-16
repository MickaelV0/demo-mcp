@.claude/stack.yml

# demo-mcp

Private **shared memory** POC (Silex talk *MCP + second cerveau*): OKF markdown
notes + links, same brain via web UI and MCP. Cloudflare Worker (Hono) + D1,
single origin `demo-mcp.roxabi.dev`.

## Layout

| Path | Role |
|------|------|
| `apps/api` | Hono Worker — REST + MCP (`POST /mcp`) + D1 + optional Vectorize/AI |
| `apps/web` | Vite SPA — TanStack Router + React Query, served as Worker assets |
| `packages/shared` | OKF parser/validator + Zod schemas (the only place schemas live) |
| `plugins/demo-mcp` | Claude Code plugin — MCP + skills |
| `.claude-plugin/` | Marketplace manifest (repo root = marketplace) |

## Local dev

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars   # else every /api/* and /mcp → 503
bun run db:migrate:local
bun run dev:api                                     # :8787 (auto-shifts if taken — check the wrangler line)
```

All `/api/*` and `/mcp` require the key (`Authorization: Bearer …` or `X-API-Key`);
`GET /health` is the only public route.

## Deviations from the fleet norm

Only what this repo does *differently* — everything else is inherited from
`~/projects/CLAUDE.md` and its `ssot/*.ssot.md` shards.

- **Branch from `main`.** This repo has no `staging` branch; `conventions.ssot.md`
  scopes the staging default to roxabi-factory / roxabi-plugins / roxabi-live /
  roxabi-boilerplate, which does not include demo-mcp.
- **No `docs/standards/` tree.** There is no standards doc to read before coding,
  and `.claude/stack.yml` omits the `standards:` block rather than point at files
  that do not exist. Follow the surrounding code and the Gotchas below.
- **No `.env`, by design** — the Worker reads `apps/api/.dev.vars`; public config
  lives in `wrangler.toml [vars]`, secrets via `wrangler secret put`.
- **`apps/api` has no tests.** Its `test` script carries `--pass-with-no-tests`,
  so a green CI proves nothing about the Worker.

> **Why no Critical Rules block here:** `/env-setup` scaffolds one (dev process,
> tiers, git prohibitions, worktree, delegation, artifacts). It was removed on
> purpose — `ssot/operator.ssot.md` already states `/dev #N` as the single entry
> with the S/F-lite/F-full tiers, the `¬--force ¬--hard ¬--amend` rule and
> "∃ matching skill → use it", and the rest is generic dev-core convention the
> skills carry themselves. A second copy here is not just noise: it silently
> contradicts the SSoT the day a shard changes. Do not let a re-run re-add it.

## Gotchas

- **Port 8787 is not guaranteed.** Another local workerd may already hold it; wrangler silently shifts to 8788+. Always read the `Ready on http://localhost:PORT` line before curling — hitting the wrong server returns plausible-but-meaningless 401s.
- **The rate limiter will bite you while testing**: 3 adds/min + 3 mods/min per IP. A burst of manual curls returns 429 and silently invalidates your results. Reset with
  `bunx wrangler d1 execute demo-mcp --local --config apps/api/wrangler.toml --command "DELETE FROM rate_buckets"`.
- **Embeddings are skipped locally.** `[[vectorize]]` is commented out in `wrangler.toml` and `AI` is a remote (billed) binding, so `embedNote`/`embedLink` return early: `embedded_at` stays NULL and `chunk_count` stays 0. Vector-search behaviour cannot be exercised on a local dev server.
- **Migrations must reach prod before deploy.** `chunk_count` (0002) is read by `embedNote`; `deploy-cloudflare.yml` is an inert stub and applies nothing, so deploying without `wrangler d1 migrations apply demo-mcp --remote` breaks every note write.
- **Both tsconfigs declare `types: ["bun"]`** — `@types/bun` must stay in `apps/api` and `packages/shared` devDeps, or `tsc` bails with TS2688 before checking a single line and silently masks real errors.
- **Middleware must be built with `createMiddleware`** (hono/factory). A bare `async (c: Context<…>, next) => …` carries no path generic, so Hono cannot thread `/:id` through it and `c.req.param("id")` degrades to `string | undefined` in every handler behind it.
- **Zod schemas live only in `packages/shared`** — the REST routes and the MCP server are two surfaces over one brain; validating in one and not the other is how they drift.
