import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));

const schema = load("../schemas/backend-1.0.schema.json");
// strictRequired is off because the if/then rules name properties declared in the parent object.
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
const validate = ajv.compile(schema);

const examplesDir = new URL("../examples/backend/", import.meta.url);
const shop = load("../examples/backend/fastapi-shop.json");

for (const file of readdirSync(examplesDir).filter((f) => f.endsWith(".json"))) {
  test(`valid example: ${file}`, () => {
    const spec = JSON.parse(readFileSync(new URL(file, examplesDir), "utf8"));
    assert.ok(validate(spec), JSON.stringify(validate.errors, null, 2));
  });
}

// Each case changes the valid shop example in one way that must be rejected.
const product = (s) => s.entities[0];
const field = (s, name) => product(s).fields.find((f) => f.name === name);

const invalid = {
  "missing specVersion": (s) => { delete s.specVersion; },
  "wrong specVersion": (s) => { s.specVersion = "2.0"; },
  "frontend projectType": (s) => { s.projectType = "frontend"; },
  "unknown framework": (s) => { s.framework = "django"; },
  "fastapi with java": (s) => { s.language = "java"; },
  "fastapi package with dots": (s) => { s.package = "com.shop"; },
  "fastapi with npm": (s) => { s.build = "npm"; },
  "nestjs with python": (s) => { s.framework = "nestjs"; s.language = "python"; },
  "nestjs with uv": (s) => { s.framework = "nestjs"; s.build = "uv"; },
  "laravel with typescript": (s) => { s.framework = "laravel"; s.language = "typescript"; },
  "laravel with npm": (s) => { s.framework = "laravel"; s.build = "npm"; },
  "unknown top-level field": (s) => { s.author = "me"; },
  "name not kebab-case": (s) => { s.name = "ShopApi"; },
  "name with path traversal": (s) => { s.name = "../evil"; },
  "unknown module": (s) => { s.modules.push("graphql"); },
  "duplicate module": (s) => { s.modules.push("docker"); },
  "entities without database": (s) => { delete s.database; },
  "entities with database none": (s) => { s.database = "none"; },
  "entity name lowercase": (s) => { product(s).name = "product"; },
  "entity without fields": (s) => { product(s).fields = []; },
  "unknown field type": (s) => { field(s, "name").type = "float"; },
  "field name snake_case": (s) => { field(s, "name").name = "full_name"; },
  "enum without values": (s) => { delete field(s, "status").values; },
  "values on non-enum": (s) => { field(s, "name").values = ["A"]; },
  "enum value lowercase": (s) => { field(s, "status").values = ["draft"]; },
  "maxLength on text": (s) => { field(s, "description").maxLength = 10; },
  "precision on integer": (s) => { field(s, "stock").precision = 10; },
  "scale on string": (s) => { field(s, "name").scale = 2; },
  "precision of zero": (s) => { field(s, "price").precision = 0; },
  "negative scale": (s) => { field(s, "price").scale = -1; },
  "min on string": (s) => { field(s, "name").min = 1; },
  "integer default as string": (s) => { field(s, "stock").default = "0"; },
  "integer default as decimal": (s) => { field(s, "stock").default = 1.5; },
  "boolean default as string": (s) => { field(s, "active").default = "true"; },
  "default on date": (s) => { field(s, "releasedOn").default = "2026-01-01"; },
  "objectId id with a SQL database": (s) => { s.entities[1].idType = "objectId"; },
  "long id with MongoDB": (s) => { s.database = "mongodb"; s.entities[1].idType = "long"; },
  "unknown database": (s) => { s.database = "oracle"; },
  "manyToMany relation": (s) => { product(s).relations[0].type = "manyToMany"; },
  "relation without target": (s) => { delete product(s).relations[0].target; },
  "too many entities": (s) => {
    s.entities = Array.from({ length: 31 }, (_, i) => ({ name: `E${i}`, fields: [{ name: "a", type: "string" }] }));
  },
};

for (const [name, mutate] of Object.entries(invalid)) {
  test(`rejects: ${name}`, () => {
    const spec = structuredClone(shop);
    mutate(spec);
    assert.equal(validate(spec), false, "the schema accepted an invalid spec");
  });
}
