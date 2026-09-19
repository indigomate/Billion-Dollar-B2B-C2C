import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GET_CACHE_TTL_MS,
  apiCacheKey,
  headerValue,
  invalidateApiCache,
  packedToResponse,
  readApiCache,
  requestUrl,
  writeApiCache,
} from "./api-cache";

describe("api GET cache", () => {
  it("returns a hit inside the TTL and misses after", () => {
    invalidateApiCache();
    const key = apiCacheKey("/api/wallet", "Bearer abcdefghijklmnop");
    writeApiCache(key, { status: 200, body: '{"spendable":10}', contentType: "application/json" }, 1_000);
    const hit = readApiCache(key, 1_000 + GET_CACHE_TTL_MS - 1);
    assert.equal(hit?.body, '{"spendable":10}');
    assert.equal(readApiCache(key, 1_000 + GET_CACHE_TTL_MS + 1), null);
  });

  it("scopes the key to the caller token so accounts cannot share a wallet", () => {
    assert.notEqual(
      apiCacheKey("/api/wallet", "Bearer user-one-token"),
      apiCacheKey("/api/wallet", "Bearer user-two-token")
    );
  });

  it("rebuilds a readable Response from a packed body", async () => {
    const res = packedToResponse({ status: 200, body: '{"ok":true}', contentType: "application/json" });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  it("reads Authorization from Headers or a plain object", () => {
    assert.equal(headerValue({ Authorization: "Bearer x" }, "authorization"), "Bearer x");
    assert.equal(headerValue(new Headers({ Authorization: "Bearer y" }), "authorization"), "Bearer y");
    assert.equal(requestUrl("https://hidi-api.onrender.com/api/wallet"), "https://hidi-api.onrender.com/api/wallet");
  });
});
