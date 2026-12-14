// ScopeGuard for Stellar — bounty scope parsing + verdict engine.
// New work for Stellar Hacks: Full Orbit (Dec 2026). The verdict idea is
// adapted from the author's earlier ScopeGuard concept; all code here is new.

const CONTRACT_RE = /\bC[A-Z2-7]{55}\b/g;
const ACCOUNT_RE = /\bG[A-Z2-7]{55}\b/g;

const OUT_SIGNALS = [
  /\bout of scope\b/i, /\bnot in scope\b/i, /\bexcluded\b/i,
  /\bdo not (test|attack)\b/i, /\bmainnet\b.*\b(prohibited|forbidden|not allowed)\b/i,
  /\bthird[- ]party\b/i, /\bsocial engineering\b/i, /\bddos\b/i,
];
const IN_SIGNALS = [
  /\bin scope\b/i, /\bsoroban\b/i, /\bsmart contract/i, /\btestnet\b/i,
  /\bcontract\b/i, /\bstellar\b/i,
];

/** Extract every Stellar address mentioned in a bounty description. */
export function extractAddresses(text = "") {
  return {
    contracts: [...new Set(text.match(CONTRACT_RE) || [])],
    accounts: [...new Set(text.match(ACCOUNT_RE) || [])],
  };
}

/**
 * Verdict for one target against a bounty description.
 * IN  = explicitly listed, or the program covers Soroban/Stellar contracts
 *       and nothing excludes this target.
 * OUT = an exclusion signal names this target / class.
 * REVIEW = not enough signal either way — ask the program, don't test yet.
 */
export function verdictFor(target, bountyText = "") {
  const text = bountyText || "";
  const listed = text.includes(target);
  const lower = text.toLowerCase();
  const idx = listed ? lower.indexOf(target.toLowerCase()) : -1;
  // Same line / bullet only — a later "Out of scope:" section must not
  // poison an address listed under "In scope:".
  const lineStart = idx >= 0 ? text.lastIndexOf("\n", idx) + 1 : 0;
  const lineEnd = idx >= 0 ? text.indexOf("\n", idx) : 0;
  const window = idx >= 0 ? text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd) : "";
  const before = idx >= 0 ? text.slice(0, idx) : "";
  const lastIn = Math.max(before.toLowerCase().lastIndexOf("in scope"), before.toLowerCase().lastIndexOf("in-scope"));
  const lastOut = Math.max(before.toLowerCase().lastIndexOf("out of scope"), before.toLowerCase().lastIndexOf("out-of-scope"), before.toLowerCase().lastIndexOf("excluded"));
  const underOutHeading = lastOut > lastIn;

  if (listed && (underOutHeading || OUT_SIGNALS.some((re) => re.test(window)))) {
    return { verdict: "OUT", reason: "Address is listed under an exclusion in the program text." };
  }
  if (listed) {
    return { verdict: "IN", reason: "Address is explicitly listed in the program text." };
  }
  if (/\b(all|any) (soroban )?contracts?\b/i.test(text) && IN_SIGNALS.some((re) => re.test(text))) {
    return { verdict: "IN", reason: "Program covers Soroban/Stellar contracts generally; no exclusion found for this target." };
  }
  if (OUT_SIGNALS.some((re) => re.test(text)) && !IN_SIGNALS.some((re) => re.test(text))) {
    return { verdict: "OUT", reason: "Program text is exclusion-only with no Stellar/Soroban coverage signal." };
  }
  return { verdict: "REVIEW", reason: "Target is not listed and coverage is ambiguous — confirm with the program before testing." };
}

/** Risk-focused test plan from on-chain facts. */
export function testPlan(facts = {}) {
  const plan = [];
  const fns = facts.functions || [];
  const names = fns.map((f) => f.name);
  const has = (re) => names.filter((n) => re.test(n));

  plan.push("Authorization: call every state-changing function from a non-admin account; expect auth failure (require_auth).");
  if (has(/upgrade|set_admin|admin/i).length)
    plan.push(`Upgrade/admin surface (${has(/upgrade|set_admin|admin/i).join(", ")}): verify only the admin can upgrade or rotate admin; test admin == contract itself / zero address cases.`);
  if (has(/mint|burn/i).length)
    plan.push(`Supply (${has(/mint|burn/i).join(", ")}): unauthorized mint/burn, overflow at i128 bounds, mint to contract address.`);
  if (has(/transfer|withdraw|deposit|claim/i).length)
    plan.push(`Value flow (${has(/transfer|withdraw|deposit|claim/i).join(", ")}): negative/zero amounts, self-transfer, transfer_from allowance bypass, reentrancy via token callbacks.`);
  if (has(/init|initialize/i).length)
    plan.push(`Initialization (${has(/init|initialize/i).join(", ")}): re-initialization after deploy, front-running init with attacker admin.`);
  if (facts.trustlines?.length)
    plan.push(`Trustlines/assets (${facts.trustlines.map((t) => t.asset_code || "XLM").join(", ")}): issuer freeze/clawback flags, authorization-required assets.`);
  if (facts.signers?.length > 1)
    plan.push(`Account signers (${facts.signers.length}): threshold weights — can a single low-weight signer move funds or change signers?`);
  plan.push("TTL/archival: instance + persistent entries near expiry — can state be archived/restored to brick or replay?");
  plan.push("Cross-contract: untrusted contract addresses passed as token/registry args; fake token implementing the same interface.");
  return plan;
}

/** Markdown report template pre-filled with the verdict + facts. */
export function reportTemplate({ target, verdict, reason, facts = {} }) {
  return [
    `# [Severity] Title — ${target}`,
    ``,
    `## Scope verdict: ${verdict}`,
    reason,
    ``,
    `## Target`,
    `- Address: \`${target}\``,
    facts.network ? `- Network: ${facts.network}` : `- Network: testnet`,
    facts.functions?.length ? `- Public functions: ${facts.functions.map((f) => f.name).join(", ")}` : ``,
    ``,
    `## Summary`,
    `One paragraph: what is broken, who is affected, worst case.`,
    ``,
    `## Proof of concept`,
    "```bash",
    `# testnet only — tx hash / contract ID of the PoC`,
    "```",
    ``,
    `## Impact`,
    `Funds at risk / liveness / data. Quantify.`,
    ``,
    `## Suggested fix`,
    `Minimal change that closes the hole.`,
  ].filter((l) => l !== undefined).join("\n");
}
