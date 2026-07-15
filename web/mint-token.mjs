// Mint a single-session, 24h invite token for the ask-petr site.
// Only someone holding TOKEN_SECRET (i.e. Petr) can mint valid tokens.
// Usage:
//   TOKEN_SECRET=... node web/mint-token.mjs [label] [site-url]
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

const label = (process.argv[2] || "guest").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
const site = process.argv[3] || process.env.ASK_PETR_URL || "";
const exp = Date.now() + 24 * 60 * 60 * 1000;
const id = crypto.randomBytes(6).toString("hex");
const payload = `${id}.${label}.${exp}`;
const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
const token = `${payload}.${sig}`;

console.log("token:  " + token);
console.log("label:  " + label);
console.log("expires:" + " " + new Date(exp).toISOString());
if (site) console.log("link:   " + site.replace(/\/$/, "") + "/?t=" + encodeURIComponent(token));
console.log("\nSingle-session: the first browser that opens the link owns it; reuse elsewhere is rejected.");
