import test from "node:test";
import assert from "node:assert/strict";
import {
  assertOrderInvariant,
  canTransition,
  normalizeAddress,
  parseUsdcUnits,
  resolveParties,
  splitUsdcFee
} from "./services-domain.js";

const owner = "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const provider = "0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const buyer = "0xCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";

test("task owner pays and accepted offer author performs work", () => {
  assert.deepEqual(resolveParties({
    kind: "task", owner, acceptedOfferAuthor: provider,
    storedBuyer: provider, storedSeller: owner
  }), { buyer: owner.toLowerCase(), seller: provider.toLowerCase() });
});

test("service listing owner performs work and accepted buyer pays", () => {
  assert.deepEqual(resolveParties({
    kind: "service", owner: provider, acceptedOfferAuthor: buyer,
    storedBuyer: provider, storedSeller: buyer
  }), { buyer: buyer.toLowerCase(), seller: provider.toLowerCase() });
});

test("direct service purchase keeps purchaser as buyer", () => {
  assert.deepEqual(resolveParties({
    kind: "service", owner: provider, storedBuyer: buyer, storedSeller: provider
  }), { buyer: buyer.toLowerCase(), seller: provider.toLowerCase() });
});

test("EVM addresses normalize without changing identity", () => {
  assert.equal(normalizeAddress(owner), owner.toLowerCase());
});

test("USDC parser uses six decimals and rejects precision loss", () => {
  assert.equal(parseUsdcUnits("1"), 1_000_000n);
  assert.equal(parseUsdcUnits("0.000001"), 1n);
  assert.equal(parseUsdcUnits("12.340500"), 12_340_500n);
  for (const value of ["0", "-1", "1.0000001", "1e2", "01", "abc"]) {
    assert.throws(() => parseUsdcUnits(value), /invalid_usdc_amount/);
  }
});

test("USDC fee matches Solidity integer arithmetic", () => {
  assert.deepEqual(splitUsdcFee(1_000_001n), { feeUnits: 100_000n, sellerUnits: 900_001n });
});

test("unfunded order must not have a deadline or payment hash", () => {
  assert.throws(() => assertOrderInvariant({
    status: "awaiting_payment", due_at: 1, work_deadline: 1
  }), /invalid_unfunded_order_state/);
  assert.doesNotThrow(() => assertOrderInvariant({
    status: "awaiting_payment", due_at: 0, work_deadline: 0
  }));
});

test("completed order requires verified funding and release references", () => {
  assert.throws(() => assertOrderInvariant({
    status: "completed", due_at: 1000, work_deadline: 1, fund_tx: null, release_tx: "0xrelease"
  }), /funding_missing/);
  assert.throws(() => assertOrderInvariant({
    status: "completed", due_at: 1000, work_deadline: 1, fund_tx: "0xfund"
  }), /release_missing/);
});

test("only permitted state transitions are accepted", () => {
  assert.equal(canTransition("awaiting_payment", "paid"), true);
  assert.equal(canTransition("awaiting_payment", "in_progress"), false);
  assert.equal(canTransition("paid", "submitted"), false);
  assert.equal(canTransition("submitted", "completed"), true);
  assert.equal(canTransition("completed", "paid"), false);
});
