// Experience tests for about-petr: the background data is present, complete, and
// well-structured, roles with dates and highlights, projects with proof-linked
// evidence, skills, and education.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log(`  PASS  ${n}`); } else { fail++; console.log(`  FAIL  ${n}`); } };

const client = new Client({ name: "experience-test", version: "0.1.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "server.mjs")], stderr: "ignore" }));
const ask = async (t, a = {}) => JSON.parse((await client.callTool({ name: t, arguments: a })).content.map((c) => c.text).join(""));

console.log("EXPERIENCE TESTS\n");

// 1. Work history.
const exp = await ask("list_experience");
check("has at least 3 roles", exp.length >= 3);
check("every role has role, org, dates, summary, highlights[]",
  exp.every((e) => e.role && e.org && e.dates && e.summary && Array.isArray(e.highlights) && e.highlights.length));
check("every role's dates include a year", exp.every((e) => /\d{4}/.test(e.dates)));
for (const org of ["Spacial Intelligence Labs", "Align", "Unity"]) {
  check(`includes the ${org} role`, exp.some((e) => e.org.includes(org)));
}
check("Align role describes computer-vision defect detection",
  exp.some((e) => e.org.includes("Align") && /defect|computer.vision|CV/i.test(e.summary + JSON.stringify(e.highlights))));

// 2. Projects.
const projects = await ask("list_projects");
check("has at least 8 projects", projects.length >= 8);
const expectedProjects = ["consent-gateway", "upload-bridge", "consent-request-protocol", "web-actor", "OpenStrate Neural Machine Perception", "OpenStrate distributed edge platform", "Align CV inspection"];
for (const name of expectedProjects) {
  check(`includes project "${name}"`, projects.some((p) => p.name.includes(name)));
}
check("every project has non-empty evidence and a proof_tier",
  projects.every((p) => Array.isArray(p.evidence) && p.evidence.length && p.proof_tier));
check("public-tier projects each include at least one URL",
  projects.filter((p) => p.proof_tier === "public").every((p) => p.evidence.some((e) => /https?:\/\//.test(e))));

// 3. get_project lookups.
check("get_project exact match works", (await ask("get_project", { name: "web-actor" })).name === "web-actor");
check("get_project partial match works", /OpenStrate/.test((await ask("get_project", { name: "osn" })).name || ""));
check("get_project missing returns found:false", (await ask("get_project", { name: "does-not-exist" })).found === false);

// 4. Skills.
const skills = await ask("list_skills");
check("has at least 10 skills", skills.length >= 10);
for (const kw of ["agentic", "WebRTC", "WebGL", "neural rendering", "edge"]) {
  check(`skills cover "${kw}"`, skills.some((s) => s.skill.toLowerCase().includes(kw.toLowerCase())));
}

// 5. Education.
const profile = await ask("get_profile");
check("education present (B.Eng, University of Victoria)",
  (profile.education || []).some((e) => /University of Victoria/.test(e.school) && /B\.Eng/.test(e.degree)));

await client.close();
console.log(`\nEXPERIENCE: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
