import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPrompt } from "../src/prompt.js";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const template = read("../../spec/prompts/backend-1.0.md.mustache");
const schema = JSON.parse(read("../../spec/schemas/backend-1.0.schema.json"));
const example = JSON.parse(read("../../spec/examples/backend/fastapi-shop.json"));
const config = JSON.parse(read("../../templates/fastapi/framework.json"));

test("embeds the schema, the example and the supported options", () => {
  const prompt = buildPrompt(template, { schema, example, configs: [config] });
  assert.ok(prompt.includes('"$id": "urn:stack-initializr:schema:backend:1.0"'));
  assert.ok(prompt.includes('"name": "shop-api"'));
  assert.ok(prompt.includes('framework "fastapi": database none, sqlite, postgres, mysql; modules docker, cors, tests.'));
});

test("uses the description or leaves a placeholder", () => {
  const empty = buildPrompt(template, { schema, example, configs: [config], description: "  " });
  assert.ok(empty.includes("[Describe your project here"));
  const filled = buildPrompt(template, { schema, example, configs: [config], description: "A library with books & loans" });
  assert.ok(filled.includes("A library with books & loans"));
  assert.ok(!filled.includes("[Describe your project here"));
});
