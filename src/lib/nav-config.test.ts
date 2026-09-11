import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mobileMoreGroups, SEEKER_DOCK, groupsForRole } from "../components/Dashboard/shell/nav-config";

describe("mobileMoreGroups", () => {
  it("drops Jobs, Blueprints, and Mentors from the seeker More sheet because they live on the dock", () => {
    const dockPaths = new Set(SEEKER_DOCK.map((item) => item.to));
    const leftover = mobileMoreGroups("seeker", true).flatMap((group) => group.items.map((item) => item.to));
    for (const path of dockPaths) {
      assert.equal(leftover.includes(path), false, `${path} should not repeat in More`);
    }
    assert.ok(leftover.includes("/dashboard"));
    assert.ok(leftover.includes("/dashboard/vault"));
    assert.equal(leftover.includes("/dashboard/journey"), false);
    assert.ok(leftover.includes("/dashboard/wallet"));
    assert.ok(leftover.includes("/admin/waitlist"));
  });
});

describe("groupsForRole", () => {
  it("keeps Vault as memory and drops Career OS from the seeker sidebar", () => {
    const paths = groupsForRole("seeker", false).flatMap((group) => group.items.map((item) => item.to));
    assert.ok(paths.includes("/dashboard/vault"));
    assert.ok(paths.includes("/dashboard/pipeline"));
    assert.equal(paths.includes("/dashboard/journey"), false);
  });

  it("puts seeker guidance on the earner home path and inquiries on the legal home path", () => {
    const earner = groupsForRole("earner", false).flatMap((group) => group.items.map((item) => item.to));
    const legal = groupsForRole("legal_partner", false).flatMap((group) => group.items.map((item) => item.to));
    assert.ok(earner.includes("/dashboard/seekers"));
    assert.ok(earner.includes("/dashboard/queue"));
    assert.ok(legal.includes("/dashboard/inquiries"));
    assert.ok(legal.includes("/dashboard/corridors"));
  });
});
