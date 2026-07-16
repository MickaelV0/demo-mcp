/**
 * Minimal MCP JSON-RPC over HTTP (tools/list + tools/call).
 * Read + write tools share REST service layer.
 */

import {
  ContributeSummarySchema,
  CreateEdgeSchema,
  CreateLinkSchema,
} from "@demo-mcp/shared";
import type { Env } from "../env";
import { checkRateLimit } from "../middleware/rate-limit";
import {
  createEdge,
  createNoteFromMarkdown,
  getNote,
  listNotes,
  updateNoteFromMarkdown,
} from "../services/notes";
import {
  contributeSummary,
  createLink,
  listLinks,
} from "../services/links";
import { hybridSearch } from "../services/search";

type JsonRpcReq = {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

const TOOLS = [
  {
    name: "memory_search",
    description:
      "Hybrid search over shared memory: OKF notes + link summaries. Prefer this for recall. Rate limit does not apply to reads.",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string" },
        limit: { type: "number" },
        type: { type: "string", description: "OKF type filter" },
        tag: { type: "string" },
      },
      required: ["q"],
    },
  },
  {
    name: "memory_list_notes",
    description: "List OKF notes (optional type/tag). Browse when not searching.",
    inputSchema: {
      type: "object",
      properties: {
        type: { type: "string" },
        tag: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "memory_get_note",
    description: "Get one note by id including tags and graph edges.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
  },
  {
    name: "memory_add_note",
    description:
      "Add an OKF markdown note. Body must start with YAML frontmatter; `type` is required. Optional: title, description, resource, tags, timestamp. Rate limit: 3 adds/min/IP.",
    inputSchema: {
      type: "object",
      properties: { markdown: { type: "string" } },
      required: ["markdown"],
    },
  },
  {
    name: "memory_update_note",
    description:
      "Replace a note with a full OKF markdown document (same frontmatter rules). Rate limit: 3 mods/min/IP.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        markdown: { type: "string" },
      },
      required: ["id", "markdown"],
    },
  },
  {
    name: "memory_link_notes",
    description: "Create a graph edge between two notes. Rate limit: 3 adds/min/IP.",
    inputSchema: {
      type: "object",
      properties: {
        from_id: { type: "string" },
        to_id: { type: "string" },
        kind: {
          type: "string",
          enum: ["related", "refines", "depends", "contradicts", "see_also"],
        },
      },
      required: ["from_id", "to_id"],
    },
  },
  {
    name: "memory_add_link",
    description:
      "Share an http(s) URL. Summary is optional and MUST be human-provided only — never invent a summary. Omit summary to leave needs_summary for others. Rate limit: 3 adds/min/IP.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["url"],
    },
  },
  {
    name: "memory_list_links",
    description:
      "List shared links. Set needs_summary=true for the human contribution queue (links without summary).",
    inputSchema: {
      type: "object",
      properties: {
        needs_summary: { type: "boolean" },
        tag: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "memory_contribute_summary",
    description:
      "Attach a human-written summary to a link that has none. Do not use model-only text without user approval. Rate limit: 3 mods/min/IP.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id", "summary"],
    },
  },
  {
    name: "memory_list_tags",
    description: "List all tags with note/link counts.",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

function textResult(data: unknown) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message: string, isError = true) {
  return {
    content: [{ type: "text", text: message }],
    isError,
  };
}

export async function handleMcpRpc(
  env: Env,
  body: JsonRpcReq,
  clientIp: string,
): Promise<unknown> {
  const id = body.id ?? null;

  if (body.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "demo-mcp", version: env.APP_RELEASE || "0.1.0" },
      },
    };
  }

  if (body.method === "notifications/initialized" || body.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (body.method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }

  if (body.method === "tools/call") {
    const name = String(body.params?.name ?? "");
    const args = (body.params?.arguments ?? {}) as Record<string, unknown>;
    try {
      const result = await callTool(env, name, args, clientIp);
      return { jsonrpc: "2.0", id, result };
    } catch (e) {
      return {
        jsonrpc: "2.0",
        id,
        result: errorResult(e instanceof Error ? e.message : String(e)),
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${body.method}` },
  };
}

async function enforce(
  env: Env,
  ip: string,
  bucket: "add" | "mod",
): Promise<string | null> {
  const r = await checkRateLimit(env.DB, ip, bucket);
  if (!r.ok) {
    return `rate_limit: ${bucket} limit ${r.limit}/min, retry in ${r.retry_after_sec}s`;
  }
  return null;
}

async function callTool(
  env: Env,
  name: string,
  args: Record<string, unknown>,
  ip: string,
) {
  switch (name) {
    case "memory_search": {
      const q = String(args.q ?? "");
      if (!q) return errorResult("q required");
      return textResult(
        await hybridSearch(env, q, {
          limit: Number(args.limit ?? 20),
          type: args.type ? String(args.type) : undefined,
          tag: args.tag ? String(args.tag) : undefined,
        }),
      );
    }
    case "memory_list_notes": {
      return textResult({
        notes: await listNotes(env.DB, {
          type: args.type ? String(args.type) : undefined,
          tag: args.tag ? String(args.tag) : undefined,
          limit: Number(args.limit ?? 50),
        }),
      });
    }
    case "memory_get_note": {
      const note = await getNote(env.DB, String(args.id ?? ""));
      if (!note) return errorResult("not found");
      return textResult({ note });
    }
    case "memory_add_note": {
      const rl = await enforce(env, ip, "add");
      if (rl) return errorResult(rl);
      const r = await createNoteFromMarkdown(env, String(args.markdown ?? ""));
      if (!r.ok) return errorResult(`${r.error}: ${(r.details ?? []).join("; ")}`);
      return textResult({ note: r.note });
    }
    case "memory_update_note": {
      const rl = await enforce(env, ip, "mod");
      if (rl) return errorResult(rl);
      const r = await updateNoteFromMarkdown(
        env,
        String(args.id ?? ""),
        String(args.markdown ?? ""),
      );
      if (!r.ok) return errorResult(`${r.error}: ${(r.details ?? []).join("; ")}`);
      return textResult({ note: r.note });
    }
    case "memory_link_notes": {
      const rl = await enforce(env, ip, "add");
      if (rl) return errorResult(rl);
      const parsed = CreateEdgeSchema.safeParse({
        to_id: args.to_id,
        kind: args.kind ?? "related",
      });
      if (!parsed.success) return errorResult("invalid edge args");
      const r = await createEdge(
        env.DB,
        String(args.from_id ?? ""),
        parsed.data.to_id,
        parsed.data.kind,
      );
      if (!r.ok) return errorResult(r.error);
      return textResult({ ok: true });
    }
    case "memory_add_link": {
      const rl = await enforce(env, ip, "add");
      if (rl) return errorResult(rl);
      const parsed = CreateLinkSchema.safeParse(args);
      if (!parsed.success) return errorResult("invalid link args");
      const r = await createLink(env, parsed.data);
      if (!r.ok) return errorResult(r.error);
      return textResult({ link: r.link });
    }
    case "memory_list_links": {
      return textResult({
        links: await listLinks(env.DB, {
          needs_summary: Boolean(args.needs_summary),
          tag: args.tag ? String(args.tag) : undefined,
          limit: Number(args.limit ?? 50),
        }),
      });
    }
    case "memory_contribute_summary": {
      const rl = await enforce(env, ip, "mod");
      if (rl) return errorResult(rl);
      const parsed = ContributeSummarySchema.safeParse({
        summary: args.summary,
      });
      if (!parsed.success) return errorResult("invalid summary");
      const r = await contributeSummary(
        env,
        String(args.id ?? ""),
        parsed.data.summary,
      );
      if (!r.ok) return errorResult(r.error);
      return textResult({ link: r.link });
    }
    case "memory_list_tags": {
      const { results } = await env.DB.prepare(
        `SELECT t.name,
           (SELECT COUNT(*) FROM note_tags nt WHERE nt.tag_id = t.id) AS note_count,
           (SELECT COUNT(*) FROM link_tags lt WHERE lt.tag_id = t.id) AS link_count
         FROM tags t ORDER BY t.name`,
      ).all();
      return textResult({ tags: results ?? [] });
    }
    default:
      return errorResult(`Unknown tool: ${name}`);
  }
}
