import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "express";
import { isReadRequest, rateLimitKey } from "./rate-limit";

const req = (over: Partial<Request>): Request =>
  ({ method: "GET", headers: {}, ip: "203.0.113.9", ...over }) as unknown as Request;

test("GET/HEAD/OPTIONS are reads; POST/PATCH/DELETE are writes", () => {
  assert.equal(isReadRequest({ method: "get" }), true);
  assert.equal(isReadRequest({ method: "HEAD" }), true);
  assert.equal(isReadRequest({ method: "OPTIONS" }), true);
  assert.equal(isReadRequest({ method: "POST" }), false);
  assert.equal(isReadRequest({ method: "PATCH" }), false);
  assert.equal(isReadRequest({ method: "DELETE" }), false);
});

test("signed-in users on the same IP get separate buckets", () => {
  const a = rateLimitKey(req({ headers: { authorization: "Bearer user-a-token-long-enough-1234" } }));
  const b = rateLimitKey(req({ headers: { authorization: "Bearer user-b-token-long-enough-5678" } }));
  assert.notEqual(a, b);
  assert.ok(a.startsWith("tok:"));
  assert.ok(!a.includes("user-a-token"), "token must not leak into the key");
});

test("same token always maps to the same bucket", () => {
  const h = { authorization: "Bearer stable-token-value-abcdefghijkl" };
  assert.equal(rateLimitKey(req({ headers: h })), rateLimitKey(req({ headers: h })));
});

test("anonymous traffic is keyed by IP", () => {
  assert.equal(rateLimitKey(req({})), "ip:203.0.113.9");
  assert.equal(rateLimitKey(req({ headers: { authorization: "Bearer x" } })), "ip:203.0.113.9");
});
