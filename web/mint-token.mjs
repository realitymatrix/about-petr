// Mint an access link for the ask-petr site. Only someone holding TOKEN_SECRET
// (i.e. Petr) can mint valid tokens.
//
// Two species of link:
//   personal invite (default) : 24h, single-session (first browser owns it)
//   application link (--app)  : 90 days, multi-session (forwardable inside a company)
//
// Usage:
//   TOKEN_SECRET=... node web/mint-token.mjs <label> [site-url] [--app] [--days N]
//   (or put the secret in ~/.ask-petr-secret)
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let secret = process.env.TOKEN_SECRET;
const secretFile = path.join(os.homedir(), ".ask-petr-secret");
if (!secret && fs.existsSync(secretFile)) secret = fs.readFileSync(secretFile, "utf8").trim();
if (!secret) {
  console.error("No TOKEN_SECRET env var and no ~/.ask-petr-secret file.");
  process.exit(1);
}

const argv = process.argv.slice(2);
const isApp = argv.includes("--app");
const daysIdx = argv.indexOf("--days");
const days = daysIdx >= 0 ? Number(argv[daysIdx + 1]) : isApp ? 90 : 1;
const positional = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--days");

const label = (positional[0] || "guest").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
const site = positional[1] || process.env.ASK_PETR_URL || "";
const mode = isApp ? "m" : "s"; // m = multi-session, s = single-session
const exp = Date.now() + days * 24 * 60 * 60 * 1000;
const id = crypto.randomBytes(6).toString("hex");
const payload = `${id}.${label}.${exp}.${mode}`;
const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
const token = `${payload}.${sig}`;

console.log("token:   " + token);
console.log("label:   " + label);
console.log("kind:    " + (isApp ? "application link" : "personal invite"));
console.log("expires: " + new Date(exp).toISOString() + `  (${days} day${days === 1 ? "" : "s"})`);
if (site) console.log("link:    " + site.replace(/\/$/, "") + "/?t=" + encodeURIComponent(token));
console.log(isApp
  ? "\nMulti-session: anyone holding this link can open it (forwarding inside the company is expected).\nStateless: survives redeploys. Label appears in Cloud Run logs on each redemption."
  : "\nSingle-session: the first browser that opens the link owns it; reuse elsewhere is rejected.");
