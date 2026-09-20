import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACCOUNT_DELETE_FAILED_MESSAGE,
  sanitizeAccountDeleteError,
} from "./account-delete-error";

describe("sanitizeAccountDeleteError", () => {
  it("hides drizzle Failed query + uid params", () => {
    const leaked =
      'Failed query: delete from "profiles" where "profiles"."id" = $1\nparams: pkssaRVrdmkbWlio219x76xg3Dsz22';
    assert.equal(sanitizeAccountDeleteError(leaked), ACCOUNT_DELETE_FAILED_MESSAGE);
    assert.equal(sanitizeAccountDeleteError(leaked).includes("profiles"), false);
    assert.equal(sanitizeAccountDeleteError(leaked).includes("pkssa"), false);
  });

  it("hides space-stripped screenshot-style SQL", () => {
    const stripped =
      'Failedquery:deletefrom"profiles"where"profiles"."id"=$1params:pkssaRVrdmkbWlio219x76xg3Dsz22';
    assert.equal(sanitizeAccountDeleteError(stripped), ACCOUNT_DELETE_FAILED_MESSAGE);
  });

  it("keeps the typed-DELETE confirmation copy", () => {
    assert.equal(
      sanitizeAccountDeleteError("Type DELETE to confirm permanent account removal"),
      "Type DELETE to confirm permanent account removal"
    );
  });

  it("falls back when empty", () => {
    assert.equal(sanitizeAccountDeleteError(""), ACCOUNT_DELETE_FAILED_MESSAGE);
    assert.equal(sanitizeAccountDeleteError(undefined), ACCOUNT_DELETE_FAILED_MESSAGE);
  });
});
