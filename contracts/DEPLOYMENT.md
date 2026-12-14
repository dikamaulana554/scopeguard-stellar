# ScopeRegistry — deployment (Stellar TESTNET only)

Deployed 2026-12-14 ~20:28 WIB (13:28 UTC) for the Stellar Hacks: Full Orbit
hackathon. **Testnet only — no real funds.** The deployer was funded with
10,000 testnet XLM from Friendbot; total fees spent ≈ 0.80 testnet XLM.

## On-chain identifiers (for judges)

| Item | Value |
|---|---|
| Network | Stellar testnet (`Test SDF Network ; September 2015`, protocol 30) |
| RPC | `https://soroban-testnet.stellar.org` |
| **Contract ID** | `CDDAYG44ZCGKABA2XHARXBHHMCN7S4UWPYMGEZWT3Z2FVLR2SNTQVN55` |
| Contract (Lab) | https://lab.stellar.org/r/testnet/contract/CDDAYG44ZCGKABA2XHARXBHHMCN7S4UWPYMGEZWT3Z2FVLR2SNTQVN55 |
| Deployer account | `GBXFK3XEYH7NVCNTKO3HU2POOP44L57P6BA2GTSF33Z2YADRWN2UR3WZ` |
| WASM hash | `0585d7cc3ab315f5ddf7b9b004ff1098c886f512160654ae7c7788b94eb1acdb` |
| WASM size | 3,053 bytes (optimized) |

Transactions (all `successful=true` on Horizon testnet):

| Step | Tx hash | Ledger |
|---|---|---|
| Friendbot funding | [`3646099c7046a19fa5834dc9bb13eeec4087252791c7fa87b6b3070e01bfd46d`](https://stellar.expert/explorer/testnet/tx/3646099c7046a19fa5834dc9bb13eeec4087252791c7fa87b6b3070e01bfd46d) | 6246180 |
| Upload WASM | [`0951f15f01a9dc3bb8b46507f49532f19b1f87af272305cf8e3f3d8a0d213a25`](https://stellar.expert/explorer/testnet/tx/0951f15f01a9dc3bb8b46507f49532f19b1f87af272305cf8e3d8a0d213a25) | 6246243 |
| Deploy contract | [`df3234bb4fdee12af71fcd8b7e25bfef326d4a9099589873e9de6effb7ef7e9b`](https://stellar.expert/explorer/testnet/tx/df3234bb4fdee12af71fcd8b7e25bfef326d4a9099589873e9de6effb7ef7e9b) | 6246245 |
| Example `register` | [`3fdbd574b9033762147aa67a59ee535605ccb066df92d244e27d1cd73be623bd`](https://stellar.expert/explorer/testnet/tx/3fdbd574b9033762147aa67a59ee535605ccb066df92d244e27d1cd73be623bd) | 6246249 |

## Contract interface (`contracts/scope-registry/src/lib.rs`)

- `register(program_id: String, scope_hash: BytesN<32>, verdict: String) -> Record`
  — stores/overwrites the record in persistent storage, emits a `Registered`
  event, extends TTL (~7 days). Empty `program_id`/`verdict` panics.
- `get(program_id: String) -> Option<Record>` — `null` if never registered.
- `count() -> u32` — distinct program ids ever registered (overwrites don't recount).
- `Record { program_id, scope_hash, verdict, updated_ledger }`

Known limitation (demo): `register` is permissionless — anyone can overwrite a
record. Production would add registrar auth / an admin allowlist.

## Example record written on-chain

`scope_hash` is the SHA-256 of this repo's `examples/bounty.txt`:

```sh
sha256sum examples/bounty.txt
# fe3a64eb0bbcd6a5a6afeb64b64b6ccf51860d2e47c8fdddc4d154e33f6ff39e
```

Verified after deploy (`--send=no` simulation reads):

```json
// get --program_id example-stellar-bounty
{"program_id":"example-stellar-bounty","scope_hash":"fe3a64eb0bbcd6a5a6afeb64b64b6ccf51860d2e47c8fdddc4d154e33f6ff39e","updated_ledger":6246249,"verdict":"IN"}
// count
1
// get --program_id not-registered
null
```

## Reproduce

Toolchain used: Rust 1.100.1 (pinned in `../rust-toolchain.toml`;
soroban-sdk 29.0.1 needs rustc ≥ 1.91), `wasm32v1-none` target,
Stellar CLI 30.0.1.

```sh
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"   # if installed there
cargo test -p scope-registry                            # 1 passed
stellar contract build --package scope-registry
stellar keys generate scopeguard-testnet --network testnet --fund
stellar contract deploy \
  --wasm target/wasm32v1-none/release/scope_registry.wasm \
  --source-account scopeguard-testnet --network testnet --alias scope-registry
stellar contract invoke --id <CONTRACT_ID> \
  --source-account scopeguard-testnet --network testnet -- \
  register --program_id example-stellar-bounty \
  --scope_hash fe3a64eb0bbcd6a5a6afeb64b64b6ccf51860d2e47c8fdddc4d154e33f6ff39e \
  --verdict IN
stellar contract invoke --id <CONTRACT_ID> \
  --source-account scopeguard-testnet --network testnet --send=no -- \
  get --program_id example-stellar-bounty
stellar contract invoke --id <CONTRACT_ID> \
  --source-account scopeguard-testnet --network testnet --send=no -- count
```

### Local environment note (this VM only)

In the build VM, egress goes through an HTTP proxy that the Stellar CLI does
not honor (`client error (Connect)`, also for `keys generate --fund`), so
Friendbot was called directly with `curl` and RPC traffic was forwarded via a
throwaway local forwarder (`127.0.0.1:18080` → `https://soroban-testnet.stellar.org`,
script kept in `/tmp`, not in this repo). On a normal network the plain
`--network testnet` commands above work as-is.

## Keys

The deployer identity (`scopeguard-testnet`) is a disposable testnet-only
keypair. Its secret/seed lives **outside this repo** in
`~/.config/stellar/identity/` (mode 0600) on the build VM and is never
committed or shared. Never fund that account on mainnet or reuse it elsewhere.
