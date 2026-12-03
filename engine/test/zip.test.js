import { test } from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { createZip } from "../src/zip.js";

const files = [
  { path: "shop_api/main.py", content: "print('hi')\n" },
  { path: "README.md", content: "# Shop\n" },
];

test("packs every file under the root folder", () => {
  const entries = unzipSync(createZip(files, "shop-api"));
  assert.deepEqual(Object.keys(entries).sort(), ["shop-api/README.md", "shop-api/shop_api/main.py"]);
  assert.equal(strFromU8(entries["shop-api/shop_api/main.py"]), "print('hi')\n");
});

test("produces the same bytes for the same files in any order", () => {
  const first = createZip(files, "shop-api");
  const second = createZip([...files].reverse(), "shop-api");
  assert.deepEqual(first, second);
});

test("rejects unsafe paths", () => {
  assert.throws(() => createZip([{ path: "../x", content: "" }], "shop-api"), /Unsafe/);
  assert.throws(() => createZip(files, "../shop-api"), /Unsafe/);
});
