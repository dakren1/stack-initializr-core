import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJson, parseSpecText } from "../src/parse.js";

test("reads plain JSON", () => {
  assert.deepEqual(parseSpecText('{ "name": "shop-api" }'), { name: "shop-api" });
});

test("reads JSON inside a code fence with text around it", () => {
  const answer = 'Here is your spec:\n```json\n{ "name": "shop-api" }\n```\nEnjoy!';
  assert.deepEqual(parseSpecText(answer), { name: "shop-api" });
});

test("reads JSON surrounded by text without a fence", () => {
  assert.equal(extractJson('Sure! { "a": { "b": 1 } } Done.'), '{ "a": { "b": 1 } }');
});

test("explains empty text, broken JSON and non-objects", () => {
  assert.throws(() => parseSpecText("   "), /empty/);
  assert.throws(() => parseSpecText('{ "name": }'), /not valid JSON/);
  assert.throws(() => parseSpecText("[1, 2]"), /must be an object/);
});
