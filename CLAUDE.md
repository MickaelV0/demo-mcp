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

## Critical Rules

- **Project:** demo-mcp
- **All code changes** → worktree: `git worktree add ../demo-mcp-XXX -b feat/XXX-slug main`
- **Orchestrator** delegates to agents — only minor fixes directly

### 1. Dev Process

**Entry point: `/dev #N`** — single command that scans artifacts, shows progress, and delegates to the right phase skill.

| Tier | Criteria | Phases |
|------|----------|--------|
| **S** | ≤3 files, no arch, no risk | triage → implement → pr → validate → review → fix* → cleanup* |
| **F-lite** | Clear scope, single domain | Frame → spec → plan → implement → verify → ship |
| **F-full** | New arch, unclear reqs, >2 domains | Frame → analyze → spec → plan → implement → verify → ship |

`*` = conditional (runs only if applicable)

Phases: **Frame** (problem) → **Shape** (spec) → **Build** (code) → **Verify** (review) → **Ship** (release).

### 2. Orchestrator Delegation

Orchestrator does not modify code/docs directly. Delegate: FE→`frontend-dev` | BE→`backend-dev` | Infra→`devops` | Docs→`doc-writer` | Tests→`tester` | Fixes→`fixer`. Exception: typo/single-line. Deploy→`devops` only.

### 3. Parallel Execution

≥3 complex tasks → propose Sequential | Parallel (Recommended).
F-full + ≥4 independent tasks in 1 domain → multiple same-type agents on separate file groups.

### 4. Git

Format: `<type>(<scope>): <desc>`
Types: feat|fix|refactor|docs|style|test|chore|ci|perf
Never push without request. Never force/hard/amend. Hook fail → fix + NEW commit.

**This repo branches from `main`** — it has no `staging` branch (unlike roxabi-factory / roxabi-plugins / roxabi-live / roxabi-boilerplate).

### 5. Artifact Model

Artifacts are the state markers `/dev` uses for progress detection and resumption.

| Type | Directory | Question answered |
|------|-----------|-------------------|
| **Frame** | `artifacts/frames/` | What's the problem? |
| **Analysis** | `artifacts/analyses/` | How deep is it? |
| **Spec** | `artifacts/specs/` | What will we build? |
| **Plan** | `artifacts/plans/` | How do we build it? |
| **Visuals** | `artifacts/visuals/` | Architecture diagrams (forge-chart sidecars) |

### 6. Mandatory Worktree

```bash
git worktree add ../demo-mcp-XXX -b feat/XXX-slug main
cd ../demo-mcp-XXX && cp apps/api/.dev.vars.example apps/api/.dev.vars && bun install
```

Worktree **mandatory** for all tiers (XS, S, F-lite, F-full) — no exceptions. Only skipped for `/dev` pre-implementation artifacts (frame, analysis, spec, plan) and `/promote` release artifacts.
**Never code on `main` without worktree.**

### 7. Code Review

Conventional Comments. Block only: security, correctness, standard violations.

### 8. Coding Standards

This repo has **no `docs/standards/` tree** — there is no standards doc to read before coding, and `.claude/stack.yml` deliberately omits the `standards:` block rather than point at files that do not exist. Follow the surrounding code; the conventions that matter here are the Gotchas below.

## Skills & Agents

Skills: always use appropriate skill. Workflow skills → `dev-core` plugin.

**Shared agent rules:** Never force/hard/amend | Stage specific files only | Escalate blockers → lead | Message lead on completion.

## Gotchas

- **Port 8787 is not guaranteed.** Another local workerd may already hold it; wrangler silently shifts to 8788+. Always read the `Ready on http://localhost:PORT` line before curling — hitting the wrong server returns plausible-but-meaningless 401s.
- **The rate limiter will bite you while testing**: 3 adds/min + 3 mods/min per IP. A burst of manual curls returns 429 and silently invalidates your results. Reset with
  `bunx wrangler d1 execute demo-mcp --local --config apps/api/wrangler.toml --command "DELETE FROM rate_buckets"`.
- **Embeddings are skipped locally.** `[[vectorize]]` is commented out in `wrangler.toml` and `AI` is a remote (billed) binding, so `embedNote`/`embedLink` return early: `embedded_at` stays NULL and `chunk_count` stays 0. Vector-search behaviour cannot be exercised on a local dev server.
- **Migrations must reach prod before deploy.** `chunk_count` (0002) is read by `embedNote`; deploying the Worker without `wrangler d1 migrations apply demo-mcp --remote` breaks every note write.
- **Both tsconfigs declare `types: ["bun"]`** — `@types/bun` must stay in `apps/api` and `packages/shared` devDeps, or `tsc` bails with TS2688 before checking a single line and silently masks real errors.
- **Middleware must be built with `createMiddleware`** (hono/factory). A bare `async (c: Context<…>, next) => …` carries no path generic, so Hono cannot thread `/:id` through it and `c.req.param("id")` degrades to `string | undefined` in every handler behind it.
- **Zod schemas live only in `packages/shared`** — the REST routes and the MCP server are two surfaces over one brain; validating in one and not the other is how they drift.
