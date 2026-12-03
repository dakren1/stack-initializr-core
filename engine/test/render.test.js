import { test } from "node:test";
import assert from "node:assert/strict";
import { assertSafePath, renderProject } from "../src/render.js";

const model = {
  project: { package: "shop_api", title: "Shop Api" },
  modules: { docker: true },
  entities: [
    { pascal: "Product", snake: "product", last: false },
    { pascal: "Category", snake: "category", last: true },
  ],
};

const templates = {
  "main.mustache": "app = '{{project.title}}' # <generated> & {{project.package}}",
  "model.mustache": "{{#entity}}class {{pascal}}: pass  # in {{project.package}}{{/entity}}",
  "docker.mustache": "FROM python",
  "tests.mustache": "tests",
};
const read = async (path) => templates[path];

const render = (files) => renderProject(model, { files }, read);

test("renders project files without HTML escaping", async () => {
  const [file] = await render([{ template: "main.mustache", output: "{{project.package}}/main.py" }]);
  assert.equal(file.path, "shop_api/main.py");
  assert.equal(file.content, "app = 'Shop Api' # <generated> & shop_api");
});

test("renders one file per entity with parent keys reachable", async () => {
  const files = await render([{ template: "model.mustache", output: "models/{{entity.snake}}.py", each: "entities" }]);
  assert.deepEqual(files.map((f) => f.path), ["models/product.py", "models/category.py"]);
  assert.equal(files[1].content, "class Category: pass  # in shop_api");
});

test("skips files whose condition is false", async () => {
  const files = await render([
    { template: "docker.mustache", output: "Dockerfile", when: "modules.docker" },
    { template: "tests.mustache", output: "tests/x.py", when: "modules.tests" },
  ]);
  assert.deepEqual(files.map((f) => f.path), ["Dockerfile"]);
});

test("rejects two entries writing the same path", async () => {
  await assert.rejects(
    render([
      { template: "docker.mustache", output: "Dockerfile" },
      { template: "tests.mustache", output: "Dockerfile" },
    ]),
    /Two manifest entries/,
  );
});

test("rejects unsupported each values", async () => {
  await assert.rejects(render([{ template: "tests.mustache", output: "x", each: "fields" }]), /Unsupported/);
});

test("rejects paths that leave the project", () => {
  for (const path of ["../evil.py", "a/../../b", "/etc/passwd", "C:/x", "a\\b", "a//b", "./a", ""]) {
    assert.throws(() => assertSafePath(path), /Unsafe/, path);
  }
  assert.doesNotThrow(() => assertSafePath("shop_api/models/product.py"));
});

test("requires every condition when 'when' is a list", async () => {
  const files = await render([
    { template: "tests.mustache", output: "a.py", when: ["modules.docker", "project.package"] },
    { template: "tests.mustache", output: "b.py", when: ["modules.docker", "modules.tests"] },
  ]);
  assert.deepEqual(files.map((f) => f.path), ["a.py"]);
});
