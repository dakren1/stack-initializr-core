import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { normalize } from "../src/normalize.js";
import { modelIssues, specIssues } from "../src/semantic.js";

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const config = read("../../templates/fastapi/framework.json");
const base = { specVersion: "1.0", projectType: "backend", framework: "fastapi", name: "lib-api", database: "sqlite" };
const book = (extra = {}) => ({ name: "Book", fields: [{ name: "title", type: "string" }], ...extra });

function allIssues(spec) {
  const issues = specIssues(spec, config);
  return issues.length ? issues : modelIssues(normalize(spec, config));
}

test("accepts every FastAPI example", () => {
  const dir = new URL("../../spec/examples/backend/", import.meta.url);
  for (const file of readdirSync(dir)) {
    const spec = read(`../../spec/examples/backend/${file}`);
    if (spec.database === "mongodb") continue;
    assert.deepEqual(allIssues(spec), [], file);
  }
});

test("rejects a relation to an entity that does not exist", () => {
  const spec = { ...base, entities: [book({ relations: [{ type: "manyToOne", target: "Author", name: "author" }] })] };
  assert.deepEqual(specIssues(spec, config), [
    {
      path: "/entities/0/relations/0/target",
      code: "unknown-target",
      params: { target: "Author" },
      message: '"Author" is not an entity in this spec',
    },
  ]);
});

test("rejects repeated entities and plurals", () => {
  const spec = { ...base, entities: [book(), book(), { name: "Person", plural: "books", fields: [{ name: "x", type: "text" }] }] };
  const paths = specIssues(spec, config).map((i) => i.path);
  assert.deepEqual(paths, ["/entities/1/name", "/entities/1", "/entities/2"]);
});

test("rejects reserved words in names", () => {
  const spec = { ...base, package: "class", entities: [{ name: "Base", fields: [{ name: "from", type: "string" }] }] };
  assert.deepEqual(specIssues(spec, config).map((i) => i.path), ["/package", "/entities/0/name", "/entities/0/fields/0/name"]);
});

test("rejects inconsistent field values", () => {
  const fields = [
    { name: "status", type: "enum", values: ["NEW"], default: "OLD" },
    { name: "price", type: "decimal", precision: 4, scale: 6 },
    { name: "stock", type: "integer", min: 10, max: 1 },
  ];
  const issues = specIssues({ ...base, entities: [{ name: "Item", fields }] }, config);
  assert.deepEqual(issues.map((i) => i.path), [
    "/entities/0/fields/0/default",
    "/entities/0/fields/1/scale",
    "/entities/0/fields/2/min",
  ]);
});

test("rejects a field that clashes with a generated foreign key", () => {
  const spec = {
    ...base,
    entities: [
      { name: "Author", fields: [{ name: "name", type: "string" }] },
      book({ fields: [{ name: "authorId", type: "long" }], relations: [{ type: "manyToOne", target: "Author", name: "author" }] }),
    ],
  };
  const [issue] = allIssues(spec);
  assert.equal(issue.path, "/entities/1");
  assert.match(issue.message, /field "authorId" and the foreign key of relation "author" both become "author_id"/);
});

test("rejects a field that clashes with a generated inverse list", () => {
  const spec = {
    ...base,
    entities: [
      { name: "Author", fields: [{ name: "books", type: "text" }] },
      book({ relations: [{ type: "manyToOne", target: "Author", name: "author" }] }),
    ],
  };
  const [issue] = allIssues(spec);
  assert.equal(issue.path, "/entities/0");
  assert.match(issue.message, /the list "books" generated from Book.author/);
});
