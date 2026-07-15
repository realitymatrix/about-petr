# about-petr

**A personal capabilities MCP server for Petr Korolev.** Connect it to any MCP
client (Claude, Cursor, a custom agent) and *ask* about his background instead of
reading a resume. Every capability comes back with **proof**: a public link, a
private repo verifiable on request, or a reference-attestable claim.

It is an *accountability bridge*: the burden of proof is on the applicant, and this
server helps carry it. Ask what he can do; get back where he did it.

## Tools

| Tool | What it does |
|------|--------------|
| `get_profile` | Core profile: summary, location, status, contact, proof-tier legend |
| `list_experience` | Work history with highlights |
| `list_projects` | Software he built, each with proof links |
| `get_project` | Full detail + all evidence for one project |
| `list_skills` | Skills, each linked to the projects that evidence it |
| `verify_skill` | **Attest a claim with proof.** Returns evidence + honesty caveats, or an honest "not evidenced" |
| `assess_fit` | Given a job description, returns matching verified capabilities (with proof) and flags gaps |
| `search` | Free-text search across everything |

## Proof tiers

- **public** — clickable and verifiable right now (public repo, live demo, launched product).
- **private-on-request** — real code in a private repo; verifiable via screen-share or an access grant.
- **reference** — attestable by professional references / employment; the code is proprietary.

The server is read-only and states its own limitations (`honesty_notes`): it will
tell you what Petr does *not* claim as readily as what he does.

## Connecting this server

This is a standard [Model Context Protocol](https://modelcontextprotocol.io) stdio
server. Connect it to any MCP client (Claude Desktop, Claude Code, the Claude Agent
SDK, Cursor, etc.) in a few steps.

### Prerequisites
- **Node.js 18+** (`node --version` to check; install from nodejs.org)
- **git**

### 1. Get the server

```bash
git clone https://github.com/realitymatrix/about-petr
cd about-petr
npm install
```

Note the **absolute path** to `server.mjs` (you will paste it below). Example:
`C:/Users/you/about-petr/server.mjs` or `/home/you/about-petr/server.mjs`.

### 2. Add it to your client

**Claude Code** (CLI or IDE) — one command:
```bash
claude mcp add about-petr -- node /absolute/path/to/about-petr/server.mjs
```
Start a new session, run `/mcp`, and confirm `about-petr` is connected.

**Claude Desktop** — Settings → Developer → **Edit Config** (opens
`claude_desktop_config.json`; on Windows it is at `%APPDATA%\Claude\`, on macOS at
`~/Library/Application Support/Claude/`). Merge in:
```json
{
  "mcpServers": {
    "about-petr": {
      "command": "node",
      "args": ["C:/absolute/path/to/about-petr/server.mjs"]
    }
  }
}
```
**Fully quit and reopen** Claude Desktop. The tools/plug icon should show it connected.

**Any MCP client via `.mcp.json`** (Claude Code project config, Cursor, ...):
```json
{ "mcpServers": { "about-petr": { "command": "node", "args": ["/absolute/path/to/about-petr/server.mjs"] } } }
```

**Claude Agent SDK** (programmatic) — register it as a stdio MCP server in your
agent's `mcpServers` config using the same `command` / `args`.

### 3. Verify it connected
- In Claude Code: `/mcp` lists `about-petr` and its 8 tools.
- Standalone smoke test: `npm run check` (connects as a client and calls the tools).

### 4. Ask it things
Talk to your assistant naturally once it is connected:
- "What is Petr's WebRTC experience? Show me the proof."
- "Here is a job description: [paste]. Does Petr match it, and where are the gaps?"
- "List the software Petr has built, with links."
- "Verify that Petr has agentic-AI and MCP experience."

### Troubleshooting
- **`command not found: node`** — install Node.js 18+ and reopen your terminal/app.
- **Server will not connect** — use an ABSOLUTE path to `server.mjs`, and make sure
  you ran `npm install` in the folder.
- **Windows paths in JSON** — use forward slashes (`C:/Users/.../server.mjs`) or
  escaped backslashes (`C:\\Users\\...`).
- **Claude Desktop config edits not applying** — fully quit (not just close the
  window) and reopen; check the JSON is valid (no trailing commas).

### Easiest sharing (once published to npm)
The whole thing collapses to one line, no clone or install:
```json
{ "mcpServers": { "about-petr": { "command": "npx", "args": ["-y", "about-petr"] } } }
```

Then just ask: *"What's Petr's WebRTC experience?"*, *"Does he match this job
description?"*, *"Show me the code behind his agentic-AI work."*

## Data

All content lives in [`profile.json`](profile.json) — structured, honest, and
proof-linked. To update the profile, edit that one file.

## License

MIT.

## Ask-Petr web agent (live site)

`web/` is a public chat site where anyone can ask an AI agent about Petr's experience.
The agent (Vertex AI Gemini on Cloud Run) is grounded EXCLUSIVELY in `profile.json` -- the
same attested, proof-linked data this MCP server exposes -- and is instructed to answer
"not evidenced" rather than embellish, to surface honesty notes, and to never produce
contact details beyond the profile's contact block.

### Deploy (Cloud Run, from a machine with gcloud)

```bash
gcloud services enable run.googleapis.com aiplatform.googleapis.com cloudbuild.googleapis.com

# One-time: create your token secret (keep it; only you can mint invites)
test -f ~/.ask-petr-secret || openssl rand -hex 32 > ~/.ask-petr-secret

gcloud run deploy ask-petr \
  --source . \
  --region us-west1 \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars VERTEX_LOCATION=us-west1,VERTEX_MODEL=gemini-2.5-flash,TOKEN_SECRET=$(cat ~/.ask-petr-secret)
```

The Cloud Run service account needs `roles/aiplatform.user`. Guardrails: 16kb body limit,
20 req / 5 min / IP rate limit, temperature 0.3, 1024-token answers. `--max-instances 1`
is required: invite-token redemption state is in-memory.

### Invite-only access

The site is gated: every visitor needs a personal invite link minted by Petr. Tokens are
HMAC-signed with `TOKEN_SECRET` (so only the secret-holder can mint), expire **24 hours**
after minting, and are bound to the **first browser session** that opens them; forwarded
or reused links are refused. `--allow-unauthenticated` stays on at the Cloud Run layer;
the application enforces the gate (only `/healthz` is open).

Mint an invite on any machine holding `~/.ask-petr-secret`:

```bash
node web/mint-token.mjs recruiter-acme https://ask-petr-XXXX.run.app
# prints a one-line link valid for 24h, single session
```
