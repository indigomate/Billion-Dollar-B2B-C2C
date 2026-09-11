import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CATALOG_ITEMS,
  SEEKER_PLANS,
  LEGAL_PLANS,
  applyDiscountBps,
  formatMonthlyPrice,
  formatUsdFromCents,
  quoteCatalogItem,
} from "./pricing";

describe("pricing display", () => {
  it("formats HIDI Pro as $24.99/mo, never $25", () => {
    assert.equal(formatUsdFromCents(SEEKER_PLANS.pro.priceCents), "$24.99");
    assert.equal(formatMonthlyPrice(SEEKER_PLANS.pro.priceCents), "$24.99/mo");
    assert.equal(SEEKER_PLANS.pro.priceCents, 2499);
  });

  it("formats whole-dollar legal tiers without cents", () => {
    assert.equal(formatMonthlyPrice(LEGAL_PLANS.legal_solo.priceCents), "$149/mo");
    assert.equal(formatMonthlyPrice(LEGAL_PLANS.legal_featured.priceCents), "$349/mo");
  });

  it("formats seeker starter and premium from config cents", () => {
    assert.equal(formatMonthlyPrice(SEEKER_PLANS.starter.priceCents), "$14.99/mo");
    assert.equal(formatMonthlyPrice(SEEKER_PLANS.premium.priceCents), "$79.99/mo");
  });
});

describe("catalog quotes", () => {
  it("charges list price on Free", () => {
    const quote = quoteCatalogItem({ item: "blueprint", planId: "free", usedThisPeriod: 0 });
    assert.equal(quote.chargeCents, CATALOG_ITEMS.blueprint.listPriceCents);
    assert.equal(quote.coveredByAllotment, false);
  });

  it("applies Starter 20% blueprint and 10% session discounts", () => {
    const blueprint = quoteCatalogItem({ item: "blueprint", planId: "starter", usedThisPeriod: 0 });
    const session = quoteCatalogItem({ item: "insider_session", planId: "starter", usedThisPeriod: 0 });
    assert.equal(blueprint.chargeCents, 4000);
    assert.equal(session.chargeCents, applyDiscountBps(11900, 1000));
    assert.equal(session.chargeCents, 10710);
  });

  it("covers Pro blueprints 1–3, then 30% off", () => {
    const included = quoteCatalogItem({ item: "blueprint", planId: "pro", usedThisPeriod: 2 });
    const paid = quoteCatalogItem({ item: "blueprint", planId: "pro", usedThisPeriod: 3 });
    assert.equal(included.coveredByAllotment, true);
    assert.equal(included.chargeCents, 0);
    assert.equal(included.payoutBasisCents, 3500);
    assert.equal(paid.coveredByAllotment, false);
    assert.equal(paid.chargeCents, 3500);
  });

  it("covers Premium's first Insider Session, then ~$95.20", () => {
    const included = quoteCatalogItem({ item: "insider_session", planId: "premium", usedThisPeriod: 0 });
    const paid = quoteCatalogItem({ item: "insider_session", planId: "premium", usedThisPeriod: 1 });
    assert.equal(included.chargeCents, 0);
    assert.equal(paid.chargeCents, 9520);
    assert.equal(formatUsdFromCents(paid.chargeCents), "$95.20");
  });

  it("quotes Pro Insider Sessions at 15% off (~$101.15)", () => {
    const quote = quoteCatalogItem({ item: "insider_session", planId: "pro", usedThisPeriod: 0 });
    assert.equal(quote.chargeCents, 10115);
    assert.equal(formatUsdFromCents(quote.chargeCents), "$101.15");
  });

  it("includes monthly token grants so Free can complete one job loop", () => {
    assert.equal(SEEKER_PLANS.free.includedTokens, 150);
    assert.equal(SEEKER_PLANS.starter.includedTokens, 500);
    assert.equal(SEEKER_PLANS.pro.includedTokens, 1200);
    assert.equal(SEEKER_PLANS.premium.includedTokens, 3000);
    assert.equal(SEEKER_PLANS.pro.tokenExempt, false);
    assert.equal(SEEKER_PLANS.premium.tokenExempt, false);
    assert.equal(SEEKER_PLANS.free.roadmapMonths, 3);
    assert.equal(SEEKER_PLANS.pro.roadmapMonths, 6);
  });
});
