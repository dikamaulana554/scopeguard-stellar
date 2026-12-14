#!/usr/bin/env node
// ScopeGuard for Stellar — one command:
//   node src/cli.js --bounty-file examples/bounty.txt --contract C…
//   node src/cli.js --bounty "…" --account G… [--json]
import { readFileSync } from "node:fs";
import { extractAddresses, verdictFor, testPlan, reportTemplate } from "./scope.js";
import { targetFacts } from "./stellar.js";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

const bounty = opt("--bounty-file") ? readFileSync(opt("--bounty-file"), "utf8") : (opt("--bounty") || "");
const listed = extractAddresses(bounty);
const targets = [...new Set([
  ...(opt("--contract") ? [opt("--contract")] : []),
  ...(opt("--account") ? [opt("--account")] : []),
  ...listed.contracts, ...listed.accounts,
])];

if (!targets.length) {
  console.error("Usage: scopeguard --bounty-file bounty.txt [--contract C…] [--account G…] [--json]");
  process.exit(2);
}

const results = [];
for (const target of targets) {
  const { verdict, reason } = verdictFor(target, bounty);
  let facts = {};
  try { facts = await targetFacts(target); }
  catch (e) { facts = { error: String(e.message || e) }; }
  results.push({ target, verdict, reason, facts, plan: testPlan(facts) });
}

if (args.includes("--json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) {
    console.log(`\n=== ${r.target} ===`);
    console.log(`Verdict: ${r.verdict} — ${r.reason}`);
    if (r.facts.exists === false) console.log("On-chain: not found on testnet (not deployed / not funded).");
    if (r.facts.functions?.length) console.log(`Functions: ${r.facts.functions.map((f) => f.name).join(", ")}`);
    if (r.facts.trustlines?.length) console.log(`Trustlines: ${r.facts.trustlines.map((t) => t.asset_code).join(", ")}`);
    if (r.facts.error) console.log(`On-chain lookup: ${r.facts.error}`);
    console.log("\nTest plan:");
    r.plan.forEach((p, i) => console.log(`  ${i + 1}. ${p}`));
    console.log("\n--- Report template ---\n" + reportTemplate(r));
  }
}
