# demo-mcp — Claude Code plugin

Bundles **remote MCP** (shared memory API) + **skills** (when/how to use it).

Aligned with Claude Code plugin layout ([docs](https://code.claude.com/docs/en/plugins)):

```
plugins/demo-mcp/
├── .claude-plugin/plugin.json   # metadata + userConfig (API key)
├── .mcp.json                    # HTTP MCP → demo-mcp.roxabi.dev
├── skills/                      # savoir-faire
│   ├── memory-guide/
│   ├── memory-search/
│   ├── memory-add-note/
│   ├── memory-add-link/
│   └── memory-contribute-summary/
└── README.md
```

## Install (Claude Code)

From this public repo (marketplace root = git root):

```bash
# add marketplace once
claude plugin marketplace add MickaelV0/demo-mcp

# install plugin
claude plugin install demo-mcp@demo-mcp
```

Or local test without marketplace:

```bash
claude --plugin-dir /path/to/demo-mcp/plugins/demo-mcp
```

On enable, Claude prompts for **API key** (`userConfig.api_key`, sensitive storage).  
Get the key from the operator (`~/.roxabi/demo-mcp/api-key` on deploy host) — never commit it.

Reload after changes: `/reload-plugins`

## Skills

| Skill | Role |
|-------|------|
| `memory-guide` | Product rules + OKF + tool map |
| `memory-search` | Recall / hybrid search |
| `memory-add-note` | Write OKF notes |
| `memory-add-link` | Share URLs (no auto-summary) |
| `memory-contribute-summary` | Fill empty link summaries |

Invoke namespaced: `/demo-mcp:memory-search`, etc. Claude may also auto-invoke from description triggers.

## MCP

- URL: `https://demo-mcp.roxabi.dev/mcp`
- Auth: `Authorization: Bearer <api_key>` (from plugin userConfig)
- Tools: `memory_*` (search, notes R/W, links R/W, tags)

## Design (talk-ready)

| Layer | Role |
|-------|------|
| MCP | Tools + data (la prise) |
| Skills | Workflows + constraints (la boîte) |
| Web | Human curation at https://demo-mcp.roxabi.dev |

No secrets in the plugin package. API key is user-supplied at enable time.
