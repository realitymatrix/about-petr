// Honesty tests for about-petr: the server proves what Petr can do and refuses
// what he cannot. Unbacked claims come back verified:false; real claims come back
// verified:true with evidence; known caveats (CUDA-only C++, no direct reports,
// Go not years of production) are surfaced rather than hidden.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log(`  PASS  ${n}`); } else { fail++; console.log(`  FAIL  ${n}`); } };

const client = new Client({ name: "honesty-test", version: "0.1.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "server.mjs")], stderr: "ignore" }));
const ask = async (t, a = {}) => JSON.parse((await client.callTool({ name: t, arguments: a })).content.map((c) => c.text).join(""));

console.log("HONESTY TESTS\n");

// 1. Unbacked claims must NOT be attested.
const unbacked = ["iOS Swift mobile app", "blockchain smart contracts", "Salesforce CRM administration", "Adobe Photoshop graphic design"];
for (const skill of unbacked) {
  const r = await ask("verify_skill", { skill });
  check(`refuses to attest "${skill}" (verified:false)`, r.verified === false);
}

// 2. Real claims ARE attested, with evidence.
const backed = ["WebRTC", "MCP", "Rust", "3D Gaussian Splatting", "evaluation"];
for (const skill of backed) {
  const r = await ask("verify_skill", { skill });
  const hasEvidence = JSON.stringify(r.matches || []).match(/https?:\/\/|on request/i);
  check(`attests "${skill}" (verified:true, with evidence)`, r.verified === true && !!hasEvidence);
}

// 3. get_profile surfaces honesty_notes, including the specific caveats.
const profile = await ask("get_profile");
const notes = (profile.honesty_notes || []).join(" | ");
check("exposes honesty_notes", (profile.honesty_notes || []).length >= 3);
check("caveat: C++ is CUDA-only", /CUDA/.test(notes));
check("caveat: no formal people-management / direct reports", /direct reports|manager|management/i.test(notes));
check("caveat: Go is not years of production", /production Go|years of production/i.test(notes));

// 4. Caveats surface at the point of the claim, not just in the notes.
const cpp = await ask("verify_skill", { skill: "C++" });
check("verify_skill('C++') carries the CUDA-only caveat", JSON.stringify(cpp).includes("CUDA"));
const k8s = await ask("verify_skill", { skill: "Kubernetes" });
check("verify_skill('Kubernetes') honestly scopes Go as private / Python as public",
  /private monorepo|Python side/i.test(JSON.stringify(k8s)));

// 5. assess_fit refuses to overclaim: labels itself as overlap, returns caveats.
const fit = await ask("assess_fit", { job_description: "AI engineer with MCP and evaluation experience" });
check("assess_fit states it is keyword overlap, not a judgment", /overlap|not a judgment|honest gap/i.test(fit.guidance || ""));
check("assess_fit returns honesty_notes alongside matches", Array.isArray(fit.honesty_notes) && fit.honesty_notes.length > 0);

// 6. Every claim carries a proof tier (nothing is asserted without a tier).
const skills = await ask("list_skills");
const projects = await ask("list_projects");
check("every skill has a proof_tier", skills.every((s) => !!s.proof_tier));
check("every project has a proof_tier", projects.every((p) => !!p.proof_tier));

await client.close();
console.log(`\nHONESTY: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
