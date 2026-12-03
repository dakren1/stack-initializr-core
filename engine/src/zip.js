import { strToU8, zipSync } from "fflate";
import { assertSafePath } from "./render.js";

// Fixed timestamp so the same spec always produces the same bytes.
const FIXED_MTIME = new Date(1980, 0, 1, 0, 0, 0);

// Packs generated files under one root folder, like Spring Initializr does.
export function createZip(files, rootDir) {
  assertSafePath(rootDir);
  const entries = {};
  for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    assertSafePath(file.path);
    entries[`${rootDir}/${file.path}`] = [strToU8(file.content), { mtime: FIXED_MTIME }];
  }
  return zipSync(entries, { level: 9 });
}
