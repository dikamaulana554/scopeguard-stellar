#![no_std]
//! ScopeRegistry — a tiny on-chain registry for ScopeGuard (Stellar testnet).
//!
//! It anchors a bug-bounty program's scope to the ledger: for each
//! `program_id` it stores the SHA-256 hash of the scope document that was
//! reviewed (`scope_hash`) and the resulting `verdict` (e.g. "IN", "OUT",
//! "IN:contract-only"). Anyone can later read the record back with `get`
//! and check that the scope they are testing against is the one that was
//! registered, by re-hashing the scope document off-chain.
//!
//! NOTE (hackathon demo): `register` is permissionless — any account can
//! create or overwrite a record. That is fine for a testnet proof-of-work
//! anchor, but a production version should require the registrar's auth
//! (`registrar.require_auth()`) and/or restrict writes to an admin.

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, BytesN, Env, String,
};

/// Emitted on every `register` call.
#[contractevent]
pub struct Registered {
    #[topic]
    pub program_id: String,
    pub verdict: String,
}

/// One registered scope verdict.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Record {
    pub program_id: String,
    pub scope_hash: BytesN<32>,
    pub verdict: String,
    /// Ledger sequence at which this record was last written.
    pub updated_ledger: u32,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Record(String),
    Count,
}

// ~1 day / ~7 days at ~5s per ledger. Persistent entries are extended on
// every write so records do not get archived shortly after registration.
const TTL_THRESHOLD: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 120_960;

#[contract]
pub struct ScopeRegistry;

#[contractimpl]
impl ScopeRegistry {
    /// Register (or overwrite) the scope verdict for `program_id`.
    /// Returns the stored record. `count` only grows for new program ids.
    pub fn register(
        env: Env,
        program_id: String,
        scope_hash: BytesN<32>,
        verdict: String,
    ) -> Record {
        if program_id.len() == 0 {
            panic!("program_id must not be empty");
        }
        if verdict.len() == 0 {
            panic!("verdict must not be empty");
        }

        let key = DataKey::Record(program_id.clone());
        let is_new = !env.storage().persistent().has(&key);

        let record = Record {
            program_id: program_id.clone(),
            scope_hash,
            verdict: verdict.clone(),
            updated_ledger: env.ledger().sequence(),
        };
        env.storage().persistent().set(&key, &record);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);

        if is_new {
            let count: u32 = env
                .storage()
                .instance()
                .get(&DataKey::Count)
                .unwrap_or(0);
            env.storage()
                .instance()
                .set(&DataKey::Count, &(count + 1));
        }
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        Registered {
            program_id,
            verdict,
        }
        .publish(&env);

        record
    }

    /// Fetch the record for `program_id`, or `None` if never registered.
    pub fn get(env: Env, program_id: String) -> Option<Record> {
        env.storage()
            .persistent()
            .get(&DataKey::Record(program_id))
    }

    /// Number of distinct program ids ever registered.
    pub fn count(env: Env) -> u32 {
        env.storage()
            .instance()
            .get(&DataKey::Count)
            .unwrap_or(0)
    }
}

mod test;
