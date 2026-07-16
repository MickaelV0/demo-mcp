---
name: memory-contribute-summary
description: >-
  Contribute a human-written summary for a demo-mcp link that has none. Use for
  the contribution queue / needs_summary. Triggers: "contribute summary" |
  "links without summary" | "needs_summary" | "fill summary" | "résumer un lien".
---

# memory-contribute-summary

## Hard rule

Summary text must come from the **user** (or a human-approved draft they confirm).  
Do **not** silently generate and POST a model-only summary.

## Steps

1. If no link id yet: **`memory_list_links`** with `needs_summary=true`.
2. Present the list (url, id, title) and ask which to fill (or use $ARGUMENTS).
3. Ask the user for the summary text (or confirm their draft).
4. Call **`memory_contribute_summary`** with `id` + `summary`.
5. Confirm success; note that the link becomes searchable/vectorized once summarized.

## Batch

Respect rate limit (**3 mods / min**). For many links, do a few then pause.

$ARGUMENTS
