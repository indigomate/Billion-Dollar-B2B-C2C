import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DESKTOP_NAV_MIN_PX, isDesktopNavWidth } from "./dashboard-layout";

describe("desktop nav breakpoint", () => {
  it("keeps phones and tablets on the dock, not the sidebar", () => {
    assert.equal(isDesktopNavWidth(375), false);
    assert.equal(isDesktopNavWidth(768), false);
    assert.equal(isDesktopNavWidth(DESKTOP_NAV_MIN_PX - 1), false);
    assert.equal(isDesktopNavWidth(DESKTOP_NAV_MIN_PX), true);
    assert.equal(isDesktopNavWidth(1280), true);
  });
});
