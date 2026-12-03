import { test } from "node:test";
import assert from "node:assert/strict";
import { cases, pluralize, words } from "../src/names.js";

test("splits every casing into words", () => {
  assert.deepEqual(words("OrderItem"), ["order", "item"]);
  assert.deepEqual(words("releasedOn"), ["released", "on"]);
  assert.deepEqual(words("shop-api"), ["shop", "api"]);
  assert.deepEqual(words("HTTPServer"), ["http", "server"]);
});

test("builds all casings of a name", () => {
  assert.deepEqual(cases("OrderItem"), {
    pascal: "OrderItem",
    camel: "orderItem",
    snake: "order_item",
    kebab: "order-item",
    title: "Order Item",
  });
});

test("pluralizes with the convention rules", () => {
  assert.equal(pluralize("category"), "categories");
  assert.equal(pluralize("day"), "days");
  assert.equal(pluralize("box"), "boxes");
  assert.equal(pluralize("branch"), "branches");
  assert.equal(pluralize("status"), "statuses");
  assert.equal(pluralize("order-item"), "order-items");
});
