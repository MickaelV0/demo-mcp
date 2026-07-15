/**
 * Open Knowledge Format (OKF) v0.1 — minimal validator.
 * Spec: https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md
 *
 * Required frontmatter: `type`
 * Optional: title, description, resource, tags, timestamp
 */

import { z } from "zod";

export const OKF_FRONTMATTER_FIELDS = [
  "type",
  "title",
  "description",
  "resource",
  "tags",
  "timestamp",
] as const;

export const OkfFrontmatterSchema = z.object({
  type: z.string().min(1, "type is required"),
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  resource: z.string().min(1).optional(),
  tags: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined) return [] as string[];
      if (typeof v === "string") {
        return v
          .split(/[,\s]+/)
          .map((t) => t.trim())
          .filter(Boolean);
      }
      return v.map((t) => t.trim()).filter(Boolean);
    }),
  timestamp: z.string().optional(),
});

export type OkfFrontmatter = z.infer<typeof OkfFrontmatterSchema>;

export type ParsedOkf = {
  frontmatter: OkfFrontmatter;
  body: string;
  raw: string;
};

export type OkfParseError = {
  ok: false;
  error: string;
  details?: string[];
};

export type OkfParseSuccess = {
  ok: true;
  data: ParsedOkf;
};

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

function unquote(s: string): string {
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

/** OKF frontmatter parser (scalars + flow/block string lists). */
export function parseOkfYaml(yaml: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const lines = yaml.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i]!;
    if (!raw.trim() || raw.trimStart().startsWith("#")) {
      i++;
      continue;
    }
    if (/^\s/.test(raw)) {
      throw new Error(`Unexpected indentation: ${raw}`);
    }
    const m = raw.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/);
    if (!m) throw new Error(`Invalid YAML line: ${raw}`);
    const key = m[1]!;
    const rest = m[2]!.trim();
    i++;

    if (rest === "") {
      const list: string[] = [];
      while (i < lines.length && /^\s+-\s+/.test(lines[i]!)) {
        list.push(unquote(lines[i]!.replace(/^\s+-\s+/, "").trim()));
        i++;
      }
      result[key] = list.length ? list : "";
      continue;
    }

    if (rest.startsWith("[") && rest.endsWith("]")) {
      const inner = rest.slice(1, -1).trim();
      result[key] = inner
        ? inner.split(",").map((s) => unquote(s.trim()))
        : [];
      continue;
    }

    result[key] = unquote(rest);
  }

  return result;
}

export function parseOkfDocument(raw: string): OkfParseSuccess | OkfParseError {
  if (!raw || !raw.trim()) {
    return { ok: false, error: "Empty document" };
  }

  if (raw.includes("\0")) {
    return { ok: false, error: "Binary content rejected; markdown only" };
  }

  if (raw.length > 256 * 1024) {
    return { ok: false, error: "Document exceeds 256KB limit" };
  }

  const match = raw.match(FRONTMATTER_RE);
  if (!match) {
    return {
      ok: false,
      error: "Missing OKF YAML frontmatter (must start with --- ... ---)",
    };
  }

  const yamlBlock = match[1]!;
  const body = (match[2] ?? "").replace(/^\r?\n/, "");

  let parsed: Record<string, unknown>;
  try {
    parsed = parseOkfYaml(yamlBlock);
  } catch (e) {
    return {
      ok: false,
      error: "Invalid YAML frontmatter",
      details: [e instanceof Error ? e.message : String(e)],
    };
  }

  const validated = OkfFrontmatterSchema.safeParse(parsed);
  if (!validated.success) {
    return {
      ok: false,
      error: "OKF frontmatter validation failed",
      details: validated.error.issues.map(
        (i) => `${i.path.join(".")}: ${i.message}`,
      ),
    };
  }

  const fm = validated.data;
  fm.tags = (fm.tags ?? []).map((t) => t.toLowerCase().trim()).filter(Boolean);

  return {
    ok: true,
    data: {
      frontmatter: fm,
      body,
      raw,
    },
  };
}

/** Extract relative markdown links and [[wikilinks]] as edge targets (slugs). */
export function extractNoteLinks(body: string): string[] {
  const targets = new Set<string>();

  const mdLink = /\[([^\]]*)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdLink.exec(body))) {
    const href = m[2]!.trim();
    if (
      href.startsWith("http://") ||
      href.startsWith("https://") ||
      href.startsWith("#") ||
      href.startsWith("mailto:")
    ) {
      continue;
    }
    const slug = href
      .replace(/^\.\//, "")
      .replace(/^\/notes\//, "")
      .replace(/\.md$/i, "")
      .replace(/\/$/, "");
    if (slug) targets.add(slug);
  }

  const wiki = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
  while ((m = wiki.exec(body))) {
    const slug = m[1]!.trim().replace(/\.md$/i, "");
    if (slug) targets.add(slug);
  }

  return [...targets];
}

export function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "note"
  );
}
