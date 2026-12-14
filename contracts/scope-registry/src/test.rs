#![cfg(test)]

use super::*;
use soroban_sdk::{BytesN, Env, String};

#[test]
fn register_get_count_and_overwrite() {
    let env = Env::default();
    let contract_id = env.register(ScopeRegistry, ());
    let client = ScopeRegistryClient::new(&env, &contract_id);

    assert_eq!(client.count(), 0);
    assert_eq!(
        client.get(&String::from_str(&env, "example-program")),
        None
    );

    let hash = BytesN::from_array(&env, &[7u8; 32]);
    let record = client.register(
        &String::from_str(&env, "example-program"),
        &hash,
        &String::from_str(&env, "IN"),
    );
    assert_eq!(record.scope_hash, hash);
    assert_eq!(record.verdict, String::from_str(&env, "IN"));
    assert_eq!(client.count(), 1);
    assert_eq!(
        client.get(&String::from_str(&env, "example-program")),
        Some(record)
    );

    // Overwriting the same program_id updates the verdict but not the count.
    let hash2 = BytesN::from_array(&env, &[9u8; 32]);
    client.register(
        &String::from_str(&env, "example-program"),
        &hash2,
        &String::from_str(&env, "OUT"),
    );
    assert_eq!(client.count(), 1);
    let updated = client
        .get(&String::from_str(&env, "example-program"))
        .unwrap();
    assert_eq!(updated.scope_hash, hash2);
    assert_eq!(updated.verdict, String::from_str(&env, "OUT"));

    // A second distinct program_id bumps the count.
    client.register(
        &String::from_str(&env, "other-program"),
        &hash,
        &String::from_str(&env, "IN:contract-only"),
    );
    assert_eq!(client.count(), 2);
}
