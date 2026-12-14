// On-chain facts from Stellar testnet: Horizon (accounts) + Soroban RPC
// (contract instance + spec). Read-only, no keys, no signing.
import { rpc, xdr, Address, StrKey, contract } from "@stellar/stellar-sdk";

export const TESTNET = {
  horizon: "https://horizon-testnet.stellar.org",
  sorobanRpc: "https://soroban-testnet.stellar.org",
  passphrase: "Test SDF Network ; September 2015",
};

export function classify(address) {
  if (StrKey.isValidContract(address)) return "contract";
  if (StrKey.isValidEd25519PublicKey(address)) return "account";
  return "unknown";
}

export async function accountFacts(address, horizon = TESTNET.horizon) {
  const res = await fetch(`${horizon}/accounts/${address}`);
  if (res.status === 404) return { exists: false };
  if (!res.ok) throw new Error(`Horizon ${res.status}`);
  const a = await res.json();
  return {
    exists: true,
    sequence: a.sequence,
    balances: a.balances,
    trustlines: a.balances.filter((b) => b.asset_type !== "native"),
    signers: a.signers,
    thresholds: a.thresholds,
    flags: a.flags,
    subentryCount: a.subentry_count,
  };
}

export async function contractFacts(address, rpcUrl = TESTNET.sorobanRpc) {
  const server = new rpc.Server(rpcUrl);
  const addr = new Address(address);
  const instanceKey = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: addr.toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    })
  );
  const { entries } = await server.getLedgerEntries(instanceKey);
  if (!entries?.length) return { exists: false };
  const entry = entries[0];
  const instance = entry.val.value.val.value; // ScContractInstance
  const exec = instance.executable;
  const wasmHash = exec?.value ? Buffer.from(exec.value.value ?? exec.value).toString("hex") : null;
  const executable = exec?.switch?.name || null;

  let functions = [];
  try {
    const client = await contract.Client.from({
      contractId: address, networkPassphrase: TESTNET.passphrase, rpcUrl,
    });
    functions = client.spec.funcs().map((f) => ({
      name: f.name.toString(),
      inputs: (f.inputs || []).map((i) => i.name.toString()),
    }));
  } catch { /* spec unavailable — instance facts still useful */ }

  return {
    exists: true,
    executable,
    wasmHash,
    liveUntilLedger: entry.liveUntilLedgerSeq ?? null,
    functions,
  };
}

export async function targetFacts(address) {
  const kind = classify(address);
  if (kind === "account") return { kind, network: "testnet", ...(await accountFacts(address)) };
  if (kind === "contract") return { kind, network: "testnet", ...(await contractFacts(address)) };
  throw new Error(`Not a Stellar account (G…) or Soroban contract (C…) address: ${address}`);
}
