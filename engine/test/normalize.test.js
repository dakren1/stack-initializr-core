import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../src/normalize.js";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));

const config = load("../../templates/fastapi/framework.json");
const shop = normalize(load("../../spec/examples/backend/fastapi-shop.json"), config);
const entity = (name) => shop.entities.find((e) => e.pascal === name);
const field = (entityName, name) => entity(entityName).fields.find((f) => f.camel === name);

test("fills project defaults", () => {
  const minimal = normalize(load("../../spec/examples/backend/fastapi-minimal.json"), config);
  assert.equal(minimal.build, "uv");
  assert.equal(minimal.architecture, "layered");
  assert.equal(minimal.database, "none");
  assert.equal(minimal.project.package, "hello_api");
  assert.equal(minimal.hasEntities, false);
});

test("turns modules into flags", () => {
  assert.deepEqual(shop.modules, { docker: true, tests: true });
});

test("derives entity names, tables and paths", () => {
  assert.equal(entity("Product").table, "products");
  assert.equal(entity("Product").path, "/products");
  assert.equal(entity("Category").table, "categories");
});

test("maps field types to Python and SQLAlchemy", () => {
  const price = field("Product", "price");
  assert.equal(price.lang, "Decimal");
  assert.equal(price.column, "Numeric(10, 2)");
  assert.equal(field("Product", "name").column, "String(120)");
  assert.equal(field("Product", "releasedOn").snake, "released_on");
});

test("applies decimal and string defaults", () => {
  const spec = load("../../spec/examples/backend/fastapi-shop.json");
  spec.entities[0].fields.push({ name: "weight", type: "decimal" }, { name: "rate", type: "decimal", precision: 1 });
  spec.entities[1].fields[0].maxLength = undefined;
  const model = normalize(spec, config);
  const fields = model.entities[0].fields;
  assert.equal(fields.find((f) => f.camel === "weight").column, "Numeric(12, 2)");
  assert.equal(fields.find((f) => f.camel === "rate").column, "Numeric(1, 1)");
  assert.equal(model.entities[1].fields[0].column, "String(255)");
});

test("lists Pydantic constraints with position flags", () => {
  const price = field("Product", "price");
  assert.deepEqual(
    price.constraints.map((c) => `${c.name}=${c.value}`),
    ["ge=0", "max_digits=10", "decimal_places=2"],
  );
  assert.equal(price.constraints.at(-1).last, true);
});

test("formats default literals for Python", () => {
  assert.equal(field("Product", "active").defaultLiteral, "True");
  assert.equal(field("Product", "stock").defaultLiteral, "0");
  assert.equal(field("Product", "status").defaultLiteral, '"DRAFT"');
  assert.equal(field("Product", "description").hasDefault, false);
});

test("resolves enum classes and values", () => {
  const status = field("Product", "status");
  assert.equal(status.enumClass, "ProductStatus");
  assert.equal(status.lang, "ProductStatus");
  assert.equal(status.column, "Enum(ProductStatus)");
  assert.deepEqual(status.enumValues.map((v) => v.value), ["DRAFT", "PUBLISHED", "ARCHIVED"]);
  assert.equal(entity("Product").hasEnums, true);
});

test("maps ids with the SQLite auto-increment variant", () => {
  assert.equal(entity("Product").id.type, "long");
  assert.match(entity("Product").id.column, /with_variant\(Integer, "sqlite"\)/);
  assert.equal(entity("Category").id.type, "uuid");
});

test("collects sorted unique imports per entity", () => {
  assert.deepEqual(entity("Product").imports.map((i) => i.line), [
    "from datetime import date",
    "from decimal import Decimal",
    "from enum import Enum as PyEnum",
  ]);
});

test("resolves relations and their foreign keys", () => {
  const [category] = entity("Product").relations;
  assert.equal(category.foreignKey, "category_id");
  assert.equal(category.foreignKeyCamel, "categoryId");
  assert.equal(category.target.table, "categories");
  assert.equal(category.required, true);
});

test("adds the inverse side of each relation", () => {
  const [inverse] = entity("Category").inverseRelations;
  assert.equal(inverse.camel, "products");
  assert.equal(inverse.source.pascal, "Product");
  assert.equal(inverse.relation, "category");
});

test("names inverse relations apart when two point to the same entity", () => {
  const spec = {
    specVersion: "1.0", projectType: "backend", framework: "fastapi", name: "blog", database: "sqlite",
    entities: [
      { name: "User", fields: [{ name: "email", type: "string" }] },
      {
        name: "Post",
        fields: [{ name: "title", type: "string" }],
        relations: [
          { type: "manyToOne", target: "User", name: "author" },
          { type: "manyToOne", target: "User", name: "reviewer" },
        ],
      },
    ],
  };
  const user = normalize(spec, config).entities[0];
  assert.deepEqual(user.inverseRelations.map((r) => r.camel), ["authorPosts", "reviewerPosts"]);
});

test("uses objectId by default with MongoDB", () => {
  const mongoConfig = { ...config, idTypes: { ...config.idTypes, objectId: { lang: "PydanticObjectId", column: "" } } };
  const blog = normalize(load("../../spec/examples/backend/fastapi-mongodb.json"), mongoConfig);
  assert.equal(blog.entities[0].id.type, "objectId");
  assert.equal(blog.isMongodb, true);
});

const orders = normalize(load("../../spec/examples/backend/fastapi-orders.json"), config);
const orderItem = orders.entities.find((e) => e.pascal === "OrderItem");
const customer = orders.entities.find((e) => e.pascal === "Customer");

test("flags each field with its neutral type", () => {
  const price = orderItem.fields.find((f) => f.camel === "unitPrice");
  assert.equal(price.isDecimal, true);
  assert.equal(price.isString, false);
  assert.equal(orderItem.fields.find((f) => f.camel === "giftWrap").isBoolean, true);
});

test("gives relations the id type of their target", () => {
  const [billing] = orderItem.relations;
  assert.equal(billing.target.id.type, "uuid");
  assert.equal(billing.target.id.lang, "UUID");
});

test("gives inverse relations the snake name and foreign key of their relation", () => {
  assert.deepEqual(
    customer.inverseRelations.map((r) => [r.snake, r.relationSnake, r.foreignKey, r.required]),
    [
      ["billing_customer_order_items", "billing_customer", "billing_customer_id", true],
      ["shipping_customer_order_items", "shipping_customer", "shipping_customer_id", false],
    ],
  );
});

test("gives each relation the name of its inverse side", () => {
  assert.deepEqual(
    orderItem.relations.map((r) => r.inverse.snake),
    ["billing_customer_order_items", "shipping_customer_order_items"],
  );
  assert.equal(entity("Product").relations[0].inverse.snake, "products");
});

test("flags the id type", () => {
  assert.equal(customer.id.isUuid, true);
  assert.equal(orderItem.id.isLong, true);
  assert.equal(orderItem.id.isUuid, false);
});

test("flags the database kind", () => {
  assert.equal(shop.isSqlite, true);
  assert.equal(shop.isSql, true);
  assert.equal(shop.isPostgres, false);
  const minimal = normalize(load("../../spec/examples/backend/fastapi-minimal.json"), config);
  assert.equal(minimal.isSql, false);
});
