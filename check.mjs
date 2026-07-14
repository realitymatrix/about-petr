// Smoke test: connect to the about-petr server as an MCP client and exercise the tools.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const client = new Client({ name: "check", version: "0.1.0" }, { capabilities: {} });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "server.mjs")], stderr: "inherit" }));

const { tools } = await client.listTools();
console.log("tools:", tools.map((t) => t.name).join(", "));

async function call(name, args = {}) {
  const r = await client.callTool({ name, arguments: args });
  const text = (r.content || []).map((c) => c.text).join("");
  console.log(`\n=== ${name}(${JSON.stringify(args)}) ===`);
  console.log(text.length > 700 ? text.slice(0, 700) + "\n...(truncated)" : text);
}

await call("verify_skill", { skill: "WebRTC" });
await call("verify_skill", { skill: "kubernetes cluster admin" });
await call("assess_fit", { job_description: "Looking for an engineer with MCP, agent orchestration, RAG, and LLM evaluation experience." });
await client.close();
process.exit(0);
