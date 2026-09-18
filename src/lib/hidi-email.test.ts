import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FIREBASE_AUTH_EMAILS,
  FIREBASE_AUTH_SMS,
  HIDI_EMAIL_FROM,
  HIDI_EMAIL_FROM_NAME,
  HIDI_EMAIL_REPLY_TO,
  hidiAuthActionUrl,
  hidiEmailLogoUrl,
  passwordResetEmailBodies,
  resolveTransactionalFromEmail,
  rewriteFirebaseActionLink,
  verifyEmailBodies,
} from "./hidi-email";

describe("HIDI auth emails", () => {
  it("keeps Firebase console templates on HIDI branding and required placeholders", () => {
    assert.equal(HIDI_EMAIL_FROM, "noreply@hidijobs.com");
    for (const template of Object.values(FIREBASE_AUTH_EMAILS)) {
      assert.equal(template.senderName, HIDI_EMAIL_FROM_NAME);
      assert.equal(template.from, HIDI_EMAIL_FROM);
      assert.match(template.html, /clicktracking="off"/);
      assert.doesNotMatch(template.html, /url\d+\.hidijobs\.com/);
      assert.equal(template.replyTo, HIDI_EMAIL_REPLY_TO);
      assert.match(template.html, /%LINK%/);
      assert.match(template.html, /HIDI/);
      assert.match(template.html, /#107A65/);
      assert.match(template.html, /#0F2934/);
      assert.match(template.html, /apple-touch-icon\.png/);
      assert.match(template.html, /alt="HIDI"/);
      assert.doesNotMatch(template.html, /firebaseapp\.com/);
      assert.doesNotMatch(template.subject, /%APP_NAME%/);
    }
    assert.match(FIREBASE_AUTH_EMAILS.verifyEmail.html, /Confirm email/);
    assert.match(FIREBASE_AUTH_EMAILS.passwordReset.html, /%EMAIL%/);
    assert.match(FIREBASE_AUTH_EMAILS.emailChange.html, /%NEW_EMAIL%/);
    assert.match(FIREBASE_AUTH_EMAILS.mfaEnrollment.html, /%SECOND_FACTOR%/);
    assert.match(FIREBASE_AUTH_SMS, /%LOGIN_CODE%/);
    assert.match(FIREBASE_AUTH_SMS, /HIDI/);
  });

  it("rewrites Firebase action links onto hidijobs.com", () => {
    const generated =
      "https://hidi-career-market.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=abc&apiKey=key";
    const rewritten = rewriteFirebaseActionLink(generated, "https://hidijobs.com");
    assert.equal(
      rewritten,
      "https://hidijobs.com/auth/action?mode=resetPassword&oobCode=abc&apiKey=key"
    );
    assert.equal(hidiAuthActionUrl("https://hidijobs.com"), "https://hidijobs.com/auth/action");
    assert.equal(hidiEmailLogoUrl("https://hidijobs.com"), "https://hidijobs.com/apple-touch-icon.png");
  });

  it("builds API-sent reset and verify bodies around the HIDI action link", () => {
    const reset = passwordResetEmailBodies("https://hidijobs.com/auth/action?oobCode=1");
    assert.match(reset.html, /hidijobs\.com\/auth\/action/);
    assert.match(reset.html, /clicktracking="off"/);
    assert.match(reset.text, /hidijobs\.com\/auth\/action/);
    const verify = verifyEmailBodies("https://hidijobs.com/auth/action?oobCode=2");
    assert.equal(verify.subject, "Confirm your HIDI email");
    assert.match(verify.html, /clicktracking="off"/);
  });

  it("maps leftover donotreply onto noreply@hidijobs.com", () => {
    assert.equal(resolveTransactionalFromEmail(""), HIDI_EMAIL_FROM);
    assert.equal(resolveTransactionalFromEmail("donotreply@hidijobs.com"), HIDI_EMAIL_FROM);
    assert.equal(resolveTransactionalFromEmail("noreply@hidi.marketplace"), HIDI_EMAIL_FROM);
    assert.equal(resolveTransactionalFromEmail("noreply@hidijobs.com"), HIDI_EMAIL_FROM);
    assert.equal(resolveTransactionalFromEmail("support@hidijobs.com"), "support@hidijobs.com");
  });
});
