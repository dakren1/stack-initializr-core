import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createValidator } from "../src/validator.js";
import { describeErrors } from "../src/errors.js";

const schema = JSON.parse(readFileSync(new URL("../../spec/schemas/backend-1.0.schema.json", import.meta.url), "utf8"));
const validate = createValidator(schema);
const base = { specVersion: "1.0", projectType: "backend", framework: "fastapi", name: "shop-api" };

function issuesFor(spec) {
  assert.equal(validate(spec), false);
  return describeErrors(validate.errors);
}

test("names unknown and missing fields", () => {
  assert.deepEqual(issuesFor({ ...base, colour: "red" }), [
    { path: "/", code: "unknown-field", params: { field: "colour" }, message: 'has an unknown field "colour"' },
  ]);
  const { name, ...noName } = base;
  assert.deepEqual(issuesFor(noName), [
    { path: "/", code: "missing-field", params: { field: "name" }, message: 'is missing the field "name"' },
  ]);
});

test("lists the allowed values of an enum", () => {
  const [issue] = issuesFor({ ...base, database: "oracle" });
  assert.equal(issue.path, "/database");
  assert.match(issue.message, /must be one of: "none", "sqlite"/);
});

test("drops the if errors that only repeat the real one", () => {
  const spec = { ...base, entities: [{ name: "Product", fields: [{ name: "status", type: "enum" }] }] };
  spec.database = "sqlite";
  const issues = issuesFor(spec);
  assert.deepEqual(issues, [
    { path: "/entities/0/fields/0", code: "missing-field", params: { field: "values" }, message: 'is missing the field "values"' },
  ]);
});

test("handles a missing error list", () => {
  assert.deepEqual(describeErrors(null), []);
});

test("gives codes to type, format and length errors", () => {
  const codes = (spec) => issuesFor(spec).map((i) => i.code);
  assert.deepEqual(codes({ ...base, name: 42 }), ["wrong-type"]);
  assert.deepEqual(codes({ ...base, name: "Shop API" }), ["bad-format"]);
  assert.deepEqual(codes({ ...base, name: "a".repeat(200) }), ["too-long"]);
});
