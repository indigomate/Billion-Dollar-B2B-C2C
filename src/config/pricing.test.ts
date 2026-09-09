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
  resolveConsultationRateCents,
  formatConsultationPriceLabel,
  consultationDurationMinutes,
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
});

describe("paid consultations", () => {
  it("never treats missing or $0 stored rates as free", () => {
    assert.equal(resolveConsultationRateCents(null), CATALOG_ITEMS.insider_session.listPriceCents);
    assert.equal(resolveConsultationRateCents(undefined), CATALOG_ITEMS.insider_session.listPriceCents);
    assert.equal(resolveConsultationRateCents(0), CATALOG_ITEMS.insider_session.listPriceCents);
    assert.equal(resolveConsultationRateCents(-10), CATALOG_ITEMS.insider_session.listPriceCents);
    assert.ok(resolveConsultationRateCents(null) > 0);
  });

  it("keeps a custom earner rate when it is actually paid", () => {
    assert.equal(resolveConsultationRateCents(14900), 14900);
  });

  it("surfaces catalog price and duration, never Free copy", () => {
    const label = formatConsultationPriceLabel(0);
    assert.equal(label, `${formatUsdFromCents(CATALOG_ITEMS.insider_session.listPriceCents)} · 45-min consultation`);
    assert.equal(label.toLowerCase().includes("free"), false);
    assert.equal(consultationDurationMinutes(), 45);
    assert.equal(CATALOG_ITEMS.insider_session.listPriceCents, 11900);
  });
});
