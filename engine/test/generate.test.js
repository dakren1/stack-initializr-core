import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generate, SpecError } from "../src/generate.js";
import { createValidator } from "../src/validator.js";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const validate = createValidator(load("../../spec/schemas/backend-1.0.schema.json"));

const loadFramework = () => ({
  config: load("../../templates/fastapi/framework.json"),
  manifest: { files: [{ template: "t", output: "{{project.package}}/{{#entities}}{{snake}}{{^last}}-{{/last}}{{/entities}}.txt" }] },
  readTemplate: () => "{{project.title}}",
});

test("validates, normalizes and renders a spec", async () => {
  const files = await generate(load("../../spec/examples/backend/fastapi-shop.json"), { validate, loadFramework });
  assert.deepEqual(files, [{ path: "shop_api/product-category.txt", content: "Shop Api" }]);
});

test("stops with a SpecError on an invalid spec", async () => {
  await assert.rejects(generate({ specVersion: "1.0" }, { validate, loadFramework }), SpecError);
});

test("rejects options the framework templates do not support yet", async () => {
  const spec = { ...load("../../spec/examples/backend/fastapi-shop.json"), modules: ["docker", "auth-jwt"] };
  await assert.rejects(generate(spec, { validate, loadFramework }), (error) => {
    assert.ok(error instanceof SpecError);
    assert.deepEqual(error.issues, [
      {
        path: "/modules/1",
        code: "unsupported",
        params: { value: "auth-jwt", framework: "fastapi" },
        message: '"auth-jwt" is not supported by fastapi yet',
      },
    ]);
    return true;
  });
});

test("rejects an unsupported database", async () => {
  const spec = load("../../spec/examples/backend/fastapi-mongodb.json");
  await assert.rejects(generate(spec, { validate, loadFramework }), /"mongodb" is not supported by fastapi yet/);
});
