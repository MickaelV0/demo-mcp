---
name: memory-search
description: >-
  Search the demo-mcp shared memory (notes + link summaries). Use when the user
  wants to recall, find, or look up something in shared memory. Triggers:
  "search memory" | "recall" | "find in memory" | "what do we know about" |
  "memory search" | "cherche dans la mémoire".
---

# memory-search

## Steps

1. Call MCP tool **`memory_search`** with a concise `q` (user intent keywords).
   - Optional: `tag`, `type` (OKF type), `limit` (default 20).
2. If hits are thin, try a shorter query or `memory_list_tags` then re-search with a tag.
3. For a promising **note**, call **`memory_get_note`** with its `id` (edges + full body).
4. For a **link** hit, present `url` + `summary` (if any). If no summary, say so and offer contribute workflow.

## Response style

- Lead with the answer synthesized from hits, then cite note ids / urls.
- Do not claim knowledge that was not returned by the tools.

## Errors

| Error | Action |
|-------|--------|
| 401 / unauthorized | User must set plugin API key |
| empty results | Say so; offer to `memory_add_note` if they want to store something |

$ARGUMENTS
