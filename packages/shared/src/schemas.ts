import { z } from "zod";

export const RATE_LIMIT = {
  addPerMinute: 3,
  modPerMinute: 3,
  windowSec: 60,
} as const;

export const CreateLinkSchema = z.object({
  url: z.string().url().refine((u) => {
    try {
      const p = new URL(u);
      return p.protocol === "http:" || p.protocol === "https:";
    } catch {
      return false;
    }
  }, "url must be http(s)"),
  title: z.string().min(1).max(500).optional(),
  summary: z.string().max(8000).optional(),
  tags: z.array(z.string().min(1).max(64)).max(32).optional().default([]),
});

export type CreateLinkInput = z.infer<typeof CreateLinkSchema>;

export const ContributeSummarySchema = z.object({
  summary: z.string().min(1).max(8000),
});

export const CreateEdgeSchema = z.object({
  to_id: z.string().min(1),
  kind: z
    .enum(["related", "refines", "depends", "contradicts", "see_also"])
    .default("related"),
});

export const SearchQuerySchema = z.object({
  q: z.string().min(1).max(500),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  type: z.string().optional(),
  tag: z.string().optional(),
});

export const LIST_LIMIT = { min: 1, max: 100, default: 50 } as const;

export const ListQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(LIST_LIMIT.min)
    .max(LIST_LIMIT.max)
    .optional()
    .default(LIST_LIMIT.default),
  type: z.string().optional(),
  tag: z.string().optional(),
});

/**
 * Clamp an untrusted limit to a safe bound.
 * Services must not trust callers: `?? default` does not catch NaN, and a
 * negative value means "no limit" to SQLite. Route schemas reject garbage with
 * a 400; this is the last line of defence for non-HTTP callers (e.g. MCP).
 */
export function clampListLimit(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return LIST_LIMIT.default;
  return Math.min(Math.max(Math.trunc(n), LIST_LIMIT.min), LIST_LIMIT.max);
}

export type NoteRecord = {
  id: string;
  type: string;
  title: string | null;
  description: string | null;
  resource: string | null;
  body_md: string;
  content_hash: string;
  timestamp: string | null;
  created_at: string;
  updated_at: string;
  embedded_at: string | null;
  tags: string[];
};

export type LinkRecord = {
  id: string;
  url: string;
  title: string | null;
  summary: string | null;
  created_at: string;
  updated_at: string;
  embedded_at: string | null;
  tags: string[];
};

export type EdgeRecord = {
  from_id: string;
  to_id: string;
  kind: string;
  created_at: string;
};
