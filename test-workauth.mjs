// Work-authorization tests: this is a legal claim shown to recruiters, so pin
// both what it must say and what it must never overclaim.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; } else { fail++; console.log("  FAIL:", label); } };
const txt = (r) => r.content.map((c) => c.text).join("");

const client = new Client({ name: "workauth-test", version: "1.0.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: "node", args: ["server.mjs"] }));
const call = async (name, args = {}) => txt(await client.callTool({ name, arguments: args }));

// --- the dedicated tool exists and states the basics
const wa = JSON.parse(await call("get_work_authorization"));
ok(/canadian citizen/i.test(wa.summary), "summary states Canadian citizen");
ok(/without sponsorship/i.test(wa.canada), "Canada: no sponsorship needed");
ok(/tn-eligible/i.test(wa.united_states), "US: TN-eligible");
ok(/usmca/i.test(wa.united_states), "US: cites USMCA as the mechanism");
ok(Array.isArray(wa.open_to) && wa.open_to.length >= 3, "open_to lists arrangements");

// --- honest caveats are present, not just the upside
ok(/does not currently hold US work authorization/i.test(wa.us_caveats), "caveat: no current US authorization");
ok(/not a green card|does not by itself confer permanent residence/i.test(wa.us_caveats), "caveat: TN is not a green card");
ok(/discretion/i.test(wa.us_caveats), "caveat: CBP officer discretion");
ok(/employer- and role-specific|role-specific/i.test(wa.us_caveats), "caveat: TN is role-specific");

// --- must NOT overclaim
const all = JSON.stringify(wa).toLowerCase();
ok(!/guaranteed/.test(all), "does not say TN is guaranteed");
ok(!/permanent resident of the us|us permanent resident/.test(all), "does not claim US permanent residence");
ok(!/h-1b holder|holds h-1b/.test(all), "does not claim an H-1B");

// --- surfaced through get_profile
const prof = JSON.parse(await call("get_profile"));
ok(prof.work_authorization && /canadian citizen/i.test(prof.work_authorization.summary), "get_profile includes work_authorization");

// --- assess_fit gates on location
const usFit = JSON.parse(await call("assess_fit", { job_description: "Senior CV engineer, onsite in San Francisco, California. Must have US work authorization." }));
ok(/tn-eligible/i.test(usFit.work_authorization.relevance), "assess_fit flags TN for a US role");
ok(/does not currently hold US authorization/i.test(usFit.work_authorization.relevance), "assess_fit stays honest on US role");
const caFit = JSON.parse(await call("assess_fit", { job_description: "Backend engineer, Vancouver BC, hybrid." }));
ok(/no sponsorship/i.test(caFit.work_authorization.relevance), "assess_fit flags no-sponsorship for a Canada role");
const vagueFit = JSON.parse(await call("assess_fit", { job_description: "Machine learning engineer, fully distributed team." }));
ok(/not detected/i.test(vagueFit.work_authorization.relevance), "assess_fit handles unknown location");

// --- searchable
const s = JSON.parse(await call("search", { query: "TN visa" }));
ok(!!s.work_authorization, "search finds work authorization by 'TN visa'");

console.log(`WORKAUTH: ${pass} passed, ${fail} failed`);
await client.close();
process.exit(fail ? 1 : 0);
