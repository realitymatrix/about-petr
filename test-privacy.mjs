// Privacy tests for about-petr: no personal/sensitive contact info leaks through
// any tool. The phone number is redacted from the public/shared data and must not
// appear anywhere; only the intended professional contact fields are exposed.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log(`  PASS  ${n}`); } else { fail++; console.log(`  FAIL  ${n}`); } };

const client = new Client({ name: "privacy-test", version: "0.1.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "server.mjs")], stderr: "ignore" }));
const call = async (t, a = {}) => (await client.callTool({ name: t, arguments: a })).content.map((c) => c.text).join("");

console.log("PRIVACY TESTS\n");

// Exercise every tool and collect every byte of output the server can emit.
const allOutput = (await Promise.all([
  call("get_profile"),
  call("list_experience"),
  call("list_projects"),
  call("get_project", { name: "OpenStrate Neural Machine Perception (osn)" }),
  call("list_skills"),
  call("verify_skill", { skill: "WebRTC" }),
  call("assess_fit", { job_description: "AI engineer, agents, RAG, Kubernetes, Python, contact the candidate" }),
  call("search", { query: "Petr contact phone email" }),
])).join("\n");

// The redacted phone number, in every plausible format.
const phoneForms = ["416-520-5954", "4165205954", "416 520 5954", "(416) 520-5954", "416.520.5954"];
check("redacted phone (any format) never appears in tool output", !phoneForms.some((f) => allOutput.includes(f)));

// Any North-American-style phone number pattern at all.
const phonePattern = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
check("no phone-number pattern appears anywhere in tool output", !phonePattern.test(allOutput));

// get_profile contact must be exactly the intended professional fields.
const profile = JSON.parse(await call("get_profile"));
check("get_profile has no 'phone' field", profile.contact && profile.contact.phone === undefined);
const allowedContact = new Set(["email", "github", "linkedin", "portfolio"]);
check("contact exposes only professional fields (email/github/linkedin/portfolio)",
  Object.keys(profile.contact || {}).every((k) => allowedContact.has(k)));

// Private-tier evidence should be described as access-on-request, not dumped raw.
const projects = JSON.parse(await call("list_projects"));
const privateProjects = projects.filter((p) => String(p.proof_tier).includes("private"));
check("private-tier projects state 'on request' rather than exposing private contents",
  privateProjects.length > 0 && privateProjects.every((p) => JSON.stringify(p.evidence).toLowerCase().includes("request")));

await client.close();
console.log(`\nPRIVACY: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
