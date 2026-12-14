# scope-registry (Soroban)

Tiny on-chain registry anchoring a bug-bounty program's reviewed scope:
`program_id -> { scope_hash: BytesN<32> (SHA-256 of the scope document),
verdict: String, updated_ledger: u32 }`.

Functions: `register(program_id, scope_hash, verdict)`, `get(program_id)`,
`count()`. Emits a `Registered` event per write. Permissionless demo —
see the limitation note in `src/lib.rs`.

Build/test/deploy instructions and the live testnet contract ID + tx hashes:
[`../DEPLOYMENT.md`](../DEPLOYMENT.md).
