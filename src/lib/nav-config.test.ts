import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mobileMoreGroups, SEEKER_DOCK } from "../components/Dashboard/shell/nav-config";

describe("mobileMoreGroups", () => {
  it("drops Jobs, Blueprints, and Mentors from the seeker More sheet because they live on the dock", () => {
    const dockPaths = new Set(SEEKER_DOCK.map((item) => item.to));
    const leftover = mobileMoreGroups("seeker", true).flatMap((group) => group.items.map((item) => item.to));
    for (const path of dockPaths) {
      assert.equal(leftover.includes(path), false, `${path} should not repeat in More`);
    }
    assert.ok(leftover.includes("/dashboard"));
    assert.ok(leftover.includes("/dashboard/journey"));
    assert.ok(leftover.includes("/dashboard/wallet"));
    assert.ok(leftover.includes("/admin/waitlist"));
  });
});
