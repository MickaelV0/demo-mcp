---
name: memory-add-note
description: >-
  Add or update an OKF markdown note in demo-mcp shared memory. Use when the
  user wants to save knowledge, a runbook, a decision, or structured notes.
  Triggers: "add note" | "save to memory" | "remember this" | "store note" |
  "note OKF" | "ajoute une note".
---

# memory-add-note

## Preconditions

- Content must be **markdown + OKF frontmatter**.
- Required frontmatter field: **`type`** (e.g. `Note`, `Runbook`, `Decision`).
- Prefer one concept per note (OKF style).

## Steps

1. If the user gave free text without OKF, **wrap it** in a valid template (do not invent false facts):

```markdown
---
type: Note
title: <short title from content>
description: <one line>
tags: [<inferred lowercase tags>]
---

<body>
```

2. Optional: `memory_search` first to avoid obvious duplicates.
3. Call **`memory_add_note`** with argument `markdown` = full OKF document.
4. If updating an existing note: **`memory_update_note`** with `id` + full OKF `markdown`.
5. To link two known notes: **`memory_link_notes`** (`from_id`, `to_id`, `kind`).

## After success

- Report the note `id`, title, tags.
- Mention rate limit if user is batching many writes.

## Failures

- Validation / missing `type` → fix frontmatter and retry once.
- 429 → wait; do not loop.

$ARGUMENTS
