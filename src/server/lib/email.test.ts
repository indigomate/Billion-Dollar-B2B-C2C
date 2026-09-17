import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SENDGRID_TRANSACTIONAL_TRACKING } from "./email";

describe("SendGrid transactional tracking", () => {
  it("disables click wrapping so links stay on hidijobs.com instead of urlNNNN", () => {
    assert.equal(SENDGRID_TRANSACTIONAL_TRACKING.click_tracking.enable, false);
    assert.equal(SENDGRID_TRANSACTIONAL_TRACKING.click_tracking.enable_text, false);
    assert.equal(SENDGRID_TRANSACTIONAL_TRACKING.open_tracking.enable, false);
  });
});
