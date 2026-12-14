# ScopeGuard for Stellar

**Is this Soroban contract actually in scope — and what should you test first?**

ScopeGuard reads a bug-bounty program description plus a Stellar testnet
contract/account address, checks the target against the program text, pulls
live on-chain facts (Horizon + Soroban RPC), and prints:

1. **Verdict** — `IN` / `OUT` / `REVIEW` with the reason
2. **On-chain facts** — deployed?, public functions, trustlines, signers
3. **Test plan** — risk-focused checks adapted to the actual function surface
   (admin/upgrade, mint/burn, value flow, init, TTL/archival, cross-contract)
4. **Report template** — pre-filled Markdown for filing the finding

Built for **Stellar Hacks: Full Orbit** (Dec 2026). Testnet only, read-only,
no keys, no signing, $0.

## Demo (one command)

```bash
npm install && npm run demo
```

Runs against the example bounty in `examples/bounty.txt` and the Stellar
native asset contract on testnet. Expected: verdict `IN`, 16 public functions,
test plan covering admin, supply, and value-flow checks.

## Usage

```bash
node src/cli.js --bounty-file bounty.txt            # every C…/G… in the text
node src/cli.js --bounty-file bounty.txt --contract C…
node src/cli.js --bounty "All Soroban contracts in scope, testnet only" --account G…
node src/cli.js --bounty-file bounty.txt --json
npm test
```

## Scope Registry contract (Soroban, testnet)

`contracts/scope-registry/` anchors a scope decision on-chain:
`register(program_id, scope_hash, verdict)`, `get`, `count`. A researcher can
publish the SHA-256 of the exact program text they relied on, so a later
dispute ("was this in scope when you tested?") has a timestamped answer.

- **Contract ID (testnet):** `CDDAYG44ZCGKABA2XHARXBHHMCN7S4UWPYMGEZWT3Z2FVLR2SNTQVN55`
- Deploy tx: `df3234bb4fdee12af71fcd8b7e25bfef326d4a9099589873e9de6effb7ef7e9b`
- Example `register` tx: `3fdbd574b9033762147aa67a59ee535605ccb066df92d244e27d1cd73be623bd`
- Full details: [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md)

Build/test the contract: `stellar contract build` / `cargo test`
(Rust ≥1.91, `wasm32v1-none` target — see `rust-toolchain.toml`).

## How the verdict works

- Listed under **In scope** → `IN`; under **Out of scope / excluded** → `OUT`
- Unlisted but program covers Soroban/Stellar contracts generally → `IN`
- Unlisted and ambiguous → `REVIEW` (ask the program before testing)

Section-aware: an address under "In scope:" is not poisoned by an
"Out of scope:" section later in the same text. Covered by `npm test` (6/6).

## Honest limitations

- Heuristic text analysis, not legal advice. `REVIEW` means ask first.
- Testnet facts only. No transaction simulation yet — test plan is guidance.
- Registry `register` is permissionless (anyone can overwrite a record);
  production would need registrar auth.

## Disclosure / reuse

New work written during Stellar Hacks: Full Orbit (14–29 Dec 2026). The
*idea* (scope verdict + test plan + report template) is adapted from the
author's earlier ScopeGuard concept for another hackathon; **all code here is
new** and Stellar-specific. Dependencies: `@stellar/stellar-sdk`,
`soroban-sdk`.

## License

MIT
