#!/usr/bin/env node
// about-petr - a personal capabilities MCP server for Petr Korolev.
// Connect it to any MCP client and ask about his background; every capability
// comes back with proof (a public link, a private repo verifiable on request, or
// a reference-attestable claim). An "accountability bridge": the burden of proof
// is on the applicant, and this server helps carry it.
//
// Read-only. All data lives in profile.json. stdout/stdin are the MCP transport;
// logs go to stderr.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const P = JSON.parse(fs.readFileSync(path.join(__dirname, "profile.json"), "utf8"));
const log = (...a) => process.stderr.write("[about-petr] " + a.join(" ") + "\n");

const tools = [
  { name: "get_profile", description: "Get Petr Korolev's core profile: name, headline, summary, location, work status, contact links, and the proof-tier legend.",
    inputSchema: { type: "object", properties: {} } },
  { name: "list_experience", description: "List Petr's work experience (roles, organizations, dates, and highlights).",
    inputSchema: { type: "object", properties: {} } },
  { name: "list_projects", description: "List the software Petr has built, each with a one-line summary, its proof tier, and evidence links.",
    inputSchema: { type: "object", properties: {} } },
  { name: "get_project", description: "Get full detail and all proof/evidence for one project by name (or a partial name match).",
    inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "list_skills", description: "List Petr's skills, each linked to the projects that evidence it and its proof tier.",
    inputSchema: { type: "object", properties: {} } },
  { name: "verify_skill", description: "Attest a specific skill or claim WITH PROOF. Given a skill or keyword, returns the matching skills, the projects that evidence them, the proof tier, evidence links, and any honesty caveats. Returns an honest 'no evidence found' if the claim is not backed.",
    inputSchema: { type: "object", properties: { skill: { type: "string" } }, required: ["skill"] } },
  { name: "get_work_authorization", description: "Petr's right to work: Canada (citizen, no sponsorship needed) and the United States (TN-eligible under USMCA), including honest caveats about how TN actually works.",
    inputSchema: { type: "object", properties: {} } },
  { name: "assess_fit", description: "Given a job description or a list of required skills, return which of Petr's verified capabilities and projects match (with evidence), plus an honest note about which requirements are NOT evidenced.",
    inputSchema: { type: "object", properties: { job_description: { type: "string" } }, required: ["job_description"] } },
  { name: "search", description: "Free-text search across Petr's profile, experience, projects, and skills.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
];

function json(obj) { return { content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] }; }
const norm = (s) => String(s || "").toLowerCase();

function projectByName(name) {
  const n = norm(name);
  return P.projects.find((p) => norm(p.name) === n) || P.projects.find((p) => norm(p.name).includes(n) || n.includes(norm(p.name)));
}
function projectsFor(names) {
  return (names || []).map((n) => P.projects.find((p) => p.name === n)).filter(Boolean)
    .map((p) => ({ name: p.name, summary: p.summary, proof_tier: p.proof_tier, evidence: p.evidence }));
}

const server = new Server({ name: "about-petr", version: "0.1.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;

  if (name === "get_profile") {
    return json({ name: P.name, headline: P.headline, location: P.location, status: P.status,
      work_authorization: P.work_authorization, summary: P.summary,
      contact: P.contact, education: P.education, proof_tiers: P.proof_tiers, honesty_notes: P.honesty_notes });
  }
  if (name === "get_work_authorization") return json(P.work_authorization);
  if (name === "list_experience") return json(P.experience);
  if (name === "list_projects") {
    return json(P.projects.map((p) => ({ name: p.name, role: p.role, summary: p.summary, proof_tier: p.proof_tier, evidence: p.evidence })));
  }
  if (name === "get_project") {
    const p = projectByName(args.name);
    return p ? json(p) : json({ found: false, message: `No project matching "${args.name}". Use list_projects to see them all.` });
  }
  if (name === "list_skills") {
    return json(P.skills.map((s) => ({ skill: s.skill, proof_tier: s.proof_tier, evidenced_by: s.evidence_projects, note: s.note })));
  }
  if (name === "verify_skill") {
    const q = norm(args.skill);
    const matches = P.skills.filter((s) => norm(s.skill).includes(q) || (s.evidence_projects || []).some((n) => norm(n).includes(q)) || q.split(/\s+/).some((w) => w.length > 2 && norm(s.skill).includes(w)));
    if (!matches.length) {
      return json({ skill: args.skill, verified: false,
        message: `No evidenced skill matching "${args.skill}". Petr does not claim this, or it is not represented here. See list_skills for what is backed by proof.` });
    }
    return json({ skill: args.skill, verified: true, matches: matches.map((s) => ({
      skill: s.skill, proof_tier: s.proof_tier, note: s.note, evidence: projectsFor(s.evidence_projects) })) });
  }
  if (name === "assess_fit") {
    const jd = norm(args.job_description);
    const terms = [...new Set(jd.split(/[^a-z0-9+#./-]+/).filter((w) => w.length > 2))];
    const scored = P.skills.map((s) => {
      const hay = norm(s.skill + " " + (s.evidence_projects || []).join(" "));
      const hits = terms.filter((t) => hay.includes(t));
      return { s, hits };
    }).filter((x) => x.hits.length > 0).sort((a, b) => b.hits.length - a.hits.length);
    const matched = scored.map((x) => ({ skill: x.s.skill, matched_terms: x.hits, proof_tier: x.s.proof_tier, note: x.s.note, evidence: projectsFor(x.s.evidence_projects) }));
    // Work authorization is usually a hard gate, so answer it before skills.
    const usRole = /\b(united states|u\.s\.|usa|us-based|onsite in the us|h-1b|h1b|visa|sponsor|work authorization|green card|citizen)\b/.test(jd)
      || /\b(california|new york|seattle|austin|boston|texas|washington|san francisco|bay area|remote \(us\)|us remote)\b/.test(jd);
    const caRole = /\b(canada|canadian|vancouver|burnaby|toronto|ottawa|montreal|bc\b|british columbia)\b/.test(jd);
    return json({
      work_authorization: {
        ...P.work_authorization,
        relevance: usRole
          ? "This description looks US-based or mentions work authorization: Petr is a Canadian citizen and TN-eligible under USMCA, so he needs no lottery or cap, but he does not currently hold US authorization and would obtain TN on an offer."
          : caRole
            ? "This description looks Canada-based: Petr is a Canadian citizen in Greater Vancouver and needs no sponsorship."
            : "Location not detected in the description. Petr works in Canada without sponsorship and is TN-eligible for the US.",
      },
      matched_capabilities: matched,
      guidance: "These are Petr's capabilities that overlap the description, each with proof. This is a keyword overlap, not a judgment: the querying agent should reason about fit, and should treat any requirement not appearing above as an honest gap. See honesty_notes for known limitations.",
      honesty_notes: P.honesty_notes
    });
  }
  if (name === "search") {
    const q = norm(args.query);
    const hit = (obj) => norm(JSON.stringify(obj)).includes(q);
    return json({
      query: args.query,
      profile: hit({ h: P.headline, s: P.summary, st: P.status }) ? { headline: P.headline, summary: P.summary } : undefined,
      work_authorization: hit(P.work_authorization) ? P.work_authorization : undefined,
      experience: P.experience.filter(hit),
      projects: P.projects.filter(hit).map((p) => ({ name: p.name, summary: p.summary, proof_tier: p.proof_tier, evidence: p.evidence })),
      skills: P.skills.filter(hit).map((s) => ({ skill: s.skill, proof_tier: s.proof_tier, evidenced_by: s.evidence_projects }))
    });
  }
  return json({ error: `unknown tool ${name}` });
});

await server.connect(new StdioServerTransport());
log(`ready - ${P.projects.length} projects, ${P.skills.length} skills, all proof-linked`);
