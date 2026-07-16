---
name: memory-add-link
description: >-
  Share a URL into demo-mcp memory. Summary is optional and must be human-written.
  Triggers: "share link" | "add link" | "bookmark" | "save url" | "ajoute un lien".
---

# memory-add-link

## Hard rule

**Never invent a summary.**  
If the user did not provide a summary (or an explicit “summarize as: …”), call `memory_add_link` **without** `summary` so others can contribute later.

## Steps

1. Extract `url` (must be `http://` or `https://`).
2. Optional fields only if user provided them: `title`, `summary`, `tags`.
3. Call MCP **`memory_add_link`**.
4. Report `id`, whether `needs_summary` is true.

## Examples

User: “Save https://example.com/okf”  
→ `memory_add_link` with url only.

User: “Save https://example.com — it’s Google’s OKF blog, tags: reading”  
→ url + summary from their words + tags `["reading"]`.

## After

If `needs_summary`, offer: “I can list other links waiting for a summary” → skill `memory-contribute-summary`.

$ARGUMENTS
