import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateMonthlyEarnerPayout,
  earnerShareBpsForTransactionNumber,
  meetsMinimumPayout,
} from "./earner-payouts";
import { EARNER_PAYOUT } from "../config/pricing";

describe("volume-tiered earner share", () => {
  it("pays 70% on transactions 1–10, 60% on 11, 50% on 31", () => {
    assert.equal(earnerShareBpsForTransactionNumber(1), 7000);
    assert.equal(earnerShareBpsForTransactionNumber(10), 7000);
    assert.equal(earnerShareBpsForTransactionNumber(11), 6000);
    assert.equal(earnerShareBpsForTransactionNumber(30), 6000);
    assert.equal(earnerShareBpsForTransactionNumber(31), 5000);
  });

  it("does not apply higher tiers retroactively", () => {
    const txs = Array.from({ length: 11 }, () => ({ chargedCents: 5000 }));
    const result = calculateMonthlyEarnerPayout({ transactions: txs });
    assert.equal(result.perTransaction[9].earnerBps, 7000);
    assert.equal(result.perTransaction[9].earnerCents, 3500);
    assert.equal(result.perTransaction[10].earnerBps, 6000);
    assert.equal(result.perTransaction[10].earnerCents, 3000);
    assert.equal(result.tieredEarnerCents, 3500 * 10 + 3000);
  });

  it("steps from 60% to 50% at transaction 31", () => {
    const txs = Array.from({ length: 31 }, () => ({ chargedCents: 11900 }));
    const result = calculateMonthlyEarnerPayout({ transactions: txs });
    assert.equal(result.perTransaction[29].earnerBps, 6000);
    assert.equal(result.perTransaction[30].earnerBps, 5000);
  });
});

describe("Core Earner guarantee", () => {
  it("pays the guarantee when it exceeds tiered earnings", () => {
    const result = calculateMonthlyEarnerPayout({
      transactions: [{ chargedCents: 5000 }],
      isCoreEarner: true,
      monthlyGuaranteeCents: 20000,
    });
    assert.equal(result.tieredEarnerCents, 3500);
    assert.equal(result.payoutCents, 20000);
    assert.equal(result.guaranteeApplied, true);
  });

  it("does not stack the guarantee on top of higher tiered earnings", () => {
    const txs = Array.from({ length: 8 }, () => ({ chargedCents: 5000 }));
    const result = calculateMonthlyEarnerPayout({
      transactions: txs,
      isCoreEarner: true,
      monthlyGuaranteeCents: 15000,
    });
    assert.equal(result.tieredEarnerCents, 28000);
    assert.equal(result.payoutCents, 28000);
    assert.equal(result.guaranteeApplied, false);
  });

  it("ignores guarantee when the earner is not flagged core", () => {
    const result = calculateMonthlyEarnerPayout({
      transactions: [{ chargedCents: 5000 }],
      isCoreEarner: false,
      monthlyGuaranteeCents: 20000,
    });
    assert.equal(result.payoutCents, 3500);
  });
});

describe("minimum payout threshold", () => {
  it("uses the config minimum ($25)", () => {
    assert.equal(EARNER_PAYOUT.minimumPayoutCents, 2500);
    assert.equal(meetsMinimumPayout(2499), false);
    assert.equal(meetsMinimumPayout(2500), true);
  });
});
