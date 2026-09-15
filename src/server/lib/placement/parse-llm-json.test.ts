import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseLlmJson } from "./parse-llm-json";

describe("parseLlmJson", () => {
  it("reads fenced JSON", () => {
    const value = parseLlmJson<{ a: number }>("Here you go:\n```json\n{\"a\": 1}\n```");
    assert.equal(value.a, 1);
  });

  it("reads JSON buried in prose", () => {
    const value = parseLlmJson<{ hello: string }>("Sure. {\"hello\":\"world\"} thanks.");
    assert.equal(value.hello, "world");
  });
});
