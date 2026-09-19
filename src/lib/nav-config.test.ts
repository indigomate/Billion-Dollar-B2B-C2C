import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupsForRole, mobileMoreGroups, SEEKER_DOCK } from "../components/Dashboard/shell/nav-config";

describe("mobileMoreGroups", () => {
  it("drops Jobs, Blueprints, and Mentors from the seeker More sheet because they live on the dock", () => {
    const dockPaths = new Set(SEEKER_DOCK.map((item) => item.to));
    const leftover = mobileMoreGroups("seeker", true).flatMap((group) => group.items.map((item) => item.to));
    for (const path of dockPaths) {
      assert.equal(leftover.includes(path), false, `${path} should not repeat in More`);
    }
    assert.ok(leftover.includes("/dashboard"));
    assert.ok(leftover.includes("/dashboard/wallet"));
    assert.ok(leftover.includes("/dashboard/learn"));
    assert.ok(leftover.includes("/admin/blueprints"));
  });
});

describe("groupsForRole", () => {
  it("keeps the earner and legal desks while public signup is locked", () => {
    const earnerPaths = groupsForRole("earner", false).flatMap((group) => group.items.map((item) => item.to));
    const legalPaths = groupsForRole("legal_partner", false).flatMap((group) => group.items.map((item) => item.to));
    assert.ok(earnerPaths.includes("/dashboard/blueprints"));
    assert.ok(earnerPaths.includes("/dashboard/payouts"));
    assert.ok(legalPaths.includes("/dashboard/inquiries"));
    assert.ok(legalPaths.includes("/dashboard/compliance"));
  });

  it("puts Learn on the seeker Get help group", () => {
    const seekerPaths = groupsForRole("seeker", false).flatMap((group) => group.items.map((item) => item.to));
    assert.ok(seekerPaths.includes("/dashboard/learn"));
  });
});
