import { describe, expect, test } from "bun:test";
import { extractNoteLinks, parseOkfDocument } from "./okf";

const SAMPLE = `---
type: Note
title: Hello world
description: A sample
tags: [mcp, memory]
timestamp: 2026-07-15T10:00:00Z
---

## Body

See [[other-note]] and [x](./related.md).
`;

describe("parseOkfDocument", () => {
  test("parses valid OKF", () => {
    const r = parseOkfDocument(SAMPLE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.frontmatter.type).toBe("Note");
    expect(r.data.frontmatter.title).toBe("Hello world");
    expect(r.data.frontmatter.tags).toEqual(["mcp", "memory"]);
    expect(r.data.body).toContain("## Body");
  });

  test("rejects missing frontmatter", () => {
    const r = parseOkfDocument("# just markdown\n");
    expect(r.ok).toBe(false);
  });

  test("rejects missing type", () => {
    const r = parseOkfDocument(`---
title: No type
---
body
`);
    expect(r.ok).toBe(false);
  });

  test("parses block list tags", () => {
    const r = parseOkfDocument(`---
type: Runbook
tags:
  - sales
  - call
---
x
`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.frontmatter.tags).toEqual(["sales", "call"]);
  });
});

describe("extractNoteLinks", () => {
  test("extracts wiki and relative md links", () => {
    const links = extractNoteLinks(SAMPLE);
    expect(links).toContain("other-note");
    expect(links).toContain("related");
  });
});
