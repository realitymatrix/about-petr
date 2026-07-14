// Sanity tests for the about-petr MCP server.
// Connects as an MCP client, exercises every tool, and asserts on behavior:
// data presence, honesty (unbacked claims return verified:false), and that the
// redacted phone number never leaks in any tool output.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const outputs = [];

function check(name, cond) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}`); }
}

const client = new Client({ name: "test", version: "0.1.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "server.mjs")], stderr: "inherit" }));

async function call(tool, args = {}) {
  const r = await client.callTool({ name: tool, arguments: args });
  const text = (r.content || []).map((c) => c.text).join("");
  outputs.push(text);
  return { text, json: JSON.parse(text) };
}

console.log("\n[1] Tool discovery");
const { tools } = await client.listTools();
const names = tools.map((t) => t.name).sort();
const expected = ["assess_fit", "get_profile", "get_project", "list_experience", "list_projects", "list_skills", "search", "verify_skill"].sort();
check("all 8 expected tools present", JSON.stringify(names) === JSON.stringify(expected));

console.log("\n[2] get_profile");
const prof = await call("get_profile");
check("name is Petr Korolev", prof.json.name === "Petr Korolev");
check("has email contact", !!prof.json.contact?.email);
check("has github + linkedin + portfolio", !!prof.json.contact?.github && !!prof.json.contact?.linkedin && !!prof.json.contact?.portfolio);
check("phone NOT in profile (redacted)", !prof.json.contact?.phone);
check("exposes honesty_notes", Array.isArray(prof.json.honesty_notes) && prof.json.honesty_notes.length > 0);
check("exposes proof_tiers legend", !!prof.json.proof_tiers?.public);

console.log("\n[3] list_experience / list_projects / list_skills");
const exp = await call("list_experience");
check("experience has >= 3 roles", exp.json.length >= 3);
check("Align role present", exp.json.some((e) => /Align/.test(e.org)));
const projs = await call("list_projects");
check("projects has >= 8 entries", projs.json.length >= 8);
check("every project has proof_tier + evidence", projs.json.every((p) => p.proof_tier && Array.isArray(p.evidence) && p.evidence.length));
const skills = await call("list_skills");
check("skills has >= 10 entries", skills.json.length >= 10);
check("every skill has a proof_tier", skills.json.every((s) => s.proof_tier));

console.log("\n[4] get_project (exact / partial / missing)");
const pg = await call("get_project", { name: "consent-gateway" });
check("exact match returns the project", pg.json.name === "consent-gateway");
check("project evidence is a github link", pg.json.evidence.some((e) => /github\.com/.test(e)));
const pgPartial = await call("get_project", { name: "OpenStrate Neural" });
check("partial name match works", /OpenStrate/.test(pgPartial.json.name || ""));
const pgMiss = await call("get_project", { name: "totally-made-up-project" });
check("missing project returns found:false", pgMiss.json.found === false);

console.log("\n[5] verify_skill (backed vs. honest-not-backed)");
const vWeb = await call("verify_skill", { skill: "WebRTC" });
check("WebRTC verified:true", vWeb.json.verified === true);
check("WebRTC evidence includes a link", JSON.stringify(vWeb.json.matches).match(/https?:\/\//));
const vAgent = await call("verify_skill", { skill: "agentic AI MCP" });
check("agentic/MCP verified:true", vAgent.json.verified === true);
const vFake = await call("verify_skill", { skill: "blockchain smart contracts" });
check("unbacked claim returns verified:false (honest)", vFake.json.verified === false);
const vCpp = await call("verify_skill", { skill: "C++" });
check("C++ surfaces the CUDA-only honesty note", JSON.stringify(vCpp.json).includes("CUDA"));

console.log("\n[6] assess_fit");
const fit = await call("assess_fit", { job_description: "We need an engineer with MCP, agent orchestration, RAG, and LLM evaluation experience, plus TypeScript." });
check("assess_fit returns matched capabilities", fit.json.matched_capabilities.length > 0);
check("assess_fit matches the agentic capability", fit.json.matched_capabilities.some((m) => /agent|MCP/i.test(m.skill)));
check("assess_fit includes honesty_notes + guidance", !!fit.json.guidance && Array.isArray(fit.json.honesty_notes));

console.log("\n[7] search");
const s = await call("search", { query: "WebGL" });
check("search finds WebGL in projects or skills", JSON.stringify(s.json).includes("WebGL"));

console.log("\n[8] Global privacy check");
check("phone number never appears in ANY tool output", !outputs.some((o) => o.includes("416-520-5954") || o.includes("416-520")));

await client.close();
console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
process.exit(fail ? 1 : 0);
