import { test } from "node:test";
import assert from "node:assert/strict";
import { MESSAGES, SpecError, formatMessage, issue } from "../src/issues.js";

test("fills placeholders in the English text", () => {
  assert.deepEqual(issue("/database", "unsupported", { value: "mongodb", framework: "fastapi" }), {
    path: "/database",
    code: "unsupported",
    params: { value: "mongodb", framework: "fastapi" },
    message: '"mongodb" is not supported by fastapi yet',
  });
});

test("formats nested parts with the same catalog", () => {
  const params = { first: { code: "part-id", params: {} }, second: { code: "part-field", params: { name: "id" } }, name: "id" };
  assert.equal(formatMessage("name-clash", params), 'the id and field "id" both become "id"; rename one');
  const catalog = { "name-clash": "{first} / {second} -> {name}", "part-id": "ID" };
  assert.equal(formatMessage("name-clash", params, catalog), 'ID / field "id" -> id');
});

test("uses only word placeholders", () => {
  for (const [code, text] of Object.entries(MESSAGES)) {
    assert.doesNotMatch(text.replace(/\{\w+\}/g, ""), /[{}]/, code);
  }
});

test("lists every issue in the error message", () => {
  const error = new SpecError([issue("", "empty-text"), issue("/name", "missing-field", { field: "name" })]);
  assert.equal(error.message, 'Invalid spec:\n   The text is empty.\n  /name is missing the field "name"');
  assert.equal(error.issues.length, 2);
});
