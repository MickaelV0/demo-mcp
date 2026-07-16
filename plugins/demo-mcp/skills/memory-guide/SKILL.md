---
name: memory-guide
description: >-
  How to use the demo-mcp shared memory (OKF notes + links). Use when the user
  mentions shared memory, second brain, demo-mcp, OKF notes, or asks how this
  memory works. Triggers: "shared memory" | "demo-mcp" | "second cerveau" |
  "how does memory work" | "OKF".
---

# demo-mcp — shared memory guide

Remote **private** memory for Claude. **MCP tools = capability. This skill = savoir-faire.**

## Product rules

| Rule | Detail |
|------|--------|
| Auth | Every MCP call needs the plugin API key (`userConfig.api_key`) |
| Notes only | Markdown with **OKF** YAML frontmatter; `type` is **required** |
| Links | HTTP(S) URL ± optional **human** summary |
| Summaries | **Never auto-generate** link summaries. Only store what a human wrote. If missing → list `needs_summary` and invite contribution |
| Rate limit | **3 adds / min** and **3 mods / min** per IP — batch carefully |
| Surfaces | Same brain as https://demo-mcp.roxabi.dev (web) |

## OKF note shape

```markdown
---
type: Note
title: Short title
description: One-line summary for search
tags: [demo, mcp]
timestamp: 2026-07-16T12:00:00Z
---

## Body

Free markdown. Optional [[wikilinks]] or relative `[x](./other-id.md)` to link notes.
```

OKF fields: `type` (required), `title`, `description`, `resource`, `tags`, `timestamp`.

## MCP tools (use these, not invent REST)

| Tool | When |
|------|------|
| `memory_search` | Default for “find / recall / what do we know about X” |
| `memory_list_notes` / `memory_get_note` | Browse or open one note |
| `memory_add_note` / `memory_update_note` | Write OKF markdown only |
| `memory_link_notes` | Explicit edge between two note ids |
| `memory_add_link` | Share URL; summary only if user provided it |
| `memory_list_links` | Especially `needs_summary=true` for contribution queue |
| `memory_contribute_summary` | Human summary for a link that has none |
| `memory_list_tags` | Taxonomy overview |

## Decision tree

```
User wants context / recall     → memory_search (then get_note if needed)
User wants to save prose/knowledge → memory_add_note (OKF template)
User pastes a URL                → memory_add_link (summary only if they wrote one)
User wants to help fill gaps     → memory_list_links needs_summary=true
User asks “how does this work”   → explain this guide + web URL
401 unauthorized                 → ask user to re-enable plugin / set API key
429 rate_limit                   → wait Retry-After; do not spam retries
```

## Anti-patterns

- Do **not** invent link summaries with the model.
- Do **not** send non-markdown / missing frontmatter as a note.
- Do **not** dump huge dumps without tags/`type` — keep notes focused (one concept per note, OKF style).
- Prefer **search** before **add** to avoid duplicates.

## Related skills

- `memory-search` — recall workflow  
- `memory-add-note` — write OKF note  
- `memory-add-link` — share URL  
- `memory-contribute-summary` — fill empty summaries  
