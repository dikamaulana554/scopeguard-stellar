import { test } from "node:test";
import assert from "node:assert/strict";
import { extractAddresses, verdictFor, testPlan } from "../src/scope.js";

const C = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const G = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";

test("extracts contract + account addresses", () => {
  const { contracts, accounts } = extractAddresses(`see ${C} and ${G}`);
  assert.deepEqual(contracts, [C]);
  assert.deepEqual(accounts, [G]);
});

test("listed address is IN", () => {
  assert.equal(verdictFor(C, `In scope: ${C}`).verdict, "IN");
});

test("listed next to exclusion is OUT", () => {
  assert.equal(verdictFor(C, `Out of scope: third-party contract ${C} is excluded`).verdict, "OUT");
});

test("unlisted + general Soroban coverage is IN", () => {
  assert.equal(verdictFor(C, "All Soroban contracts are in scope on testnet").verdict, "IN");
});

test("unlisted + ambiguous is REVIEW", () => {
  assert.equal(verdictFor(C, "Rewards up to $5,000. Happy hunting!").verdict, "REVIEW");
});

test("test plan adapts to function surface", () => {
  const plan = testPlan({ functions: [{ name: "upgrade" }, { name: "mint" }, { name: "transfer" }] }).join("\n");
  assert.match(plan, /Upgrade\/admin/);
  assert.match(plan, /Supply/);
  assert.match(plan, /Value flow/);
});
