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

## Connect it

Add to your MCP client config (e.g. `.mcp.json` / `claude_desktop_config.json`):

```json
{ "mcpServers": { "about-petr": { "command": "npx", "args": ["-y", "about-petr"] } } }
```

(`npx` form works once published to npm.) Or run it from a clone:

```bash
git clone https://github.com/realitymatrix/about-petr && cd about-petr && npm install
```
```json
{ "mcpServers": { "about-petr": { "command": "node", "args": ["/path/to/about-petr/server.mjs"] } } }
```

Then just ask your assistant: *"What's Petr's WebRTC experience?"*, *"Does he match
this job description?"*, *"Show me the code behind his agentic-AI work."*

## Data

All content lives in [`profile.json`](profile.json) — structured, honest, and
proof-linked. To update the profile, edit that one file.

## License

MIT.
