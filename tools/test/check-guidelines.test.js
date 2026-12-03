import { test } from "node:test";
import assert from "node:assert/strict";
import { checkText, splitWords } from "../check-guidelines.mjs";

const rules = (path, text) => checkText(path, text).map((p) => p.rule);

test("accepts clean English code", () => {
  const code = [
    "// Retry once: the first request may hit a cold cache.",
    "const queueSize = parseInt(input, 10);",
    "test('rejects an empty name', () => {});",
  ].join("\n");
  assert.deepEqual(checkText("a.js", code), []);
});

test("splits camelCase and snake_case identifiers", () => {
  assert.deepEqual(splitWords("nombreProducto = get_user_id"), ["nombre", "producto", "get", "user", "id"]);
});

test("flags a Spanish comment", () => {
  assert.deepEqual(rules("a.js", "// obtener el usuario"), ["english-only"]);
});

test("flags a Spanish identifier", () => {
  assert.deepEqual(rules("a.ts", "const nombreProducto = 1;"), ["english-only"]);
});

test("flags a Spanish test name", () => {
  assert.deepEqual(rules("a.test.js", "test('rechaza un nombre vacio', () => {});"), ["english-only"]);
});

test("flags accented characters", () => {
  assert.deepEqual(rules("a.py", "label = 'categoría'"), ["english-only"]);
});

test("flags Spanish text in JSON", () => {
  assert.deepEqual(rules("schema.json", '{ "description": "Nombre del proyecto" }'), ["english-only"]);
});

test("does not flag English words that contain Spanish fragments", () => {
  assert.deepEqual(checkText("a.js", "const parameters = queue.console.elastic;"), []);
});

test("allows comment blocks of up to 3 lines", () => {
  assert.deepEqual(checkText("a.js", "// one\n// two\n// three\nrun();"), []);
});

test("flags line comment blocks longer than 3 lines", () => {
  assert.deepEqual(rules("a.js", "// one\n// two\n// three\n// four\nrun();"), ["short-comments"]);
});

test("flags block comments longer than 3 lines", () => {
  assert.deepEqual(rules("a.js", "/*\n * one\n * two\n */\nrun();"), ["short-comments"]);
});

test("flags hash comment blocks in Python", () => {
  assert.deepEqual(rules("a.py", "# one\n# two\n# three\n# four\nrun()"), ["short-comments"]);
});

test("ignores the shebang line", () => {
  assert.deepEqual(checkText("a.sh", "#!/bin/sh\n# one\n# two\n# three\necho ok"), []);
});

test("flags comment lines over 120 characters", () => {
  assert.deepEqual(rules("a.js", `// ${"x".repeat(130)}`), ["short-comments"]);
});

test("skips lines marked with guidelines-ignore", () => {
  assert.deepEqual(checkText("a.js", "const tz = 'America/Los_Angeles'; // guidelines-ignore"), []);
});
