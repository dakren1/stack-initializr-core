#!/usr/bin/env node
// Usage: node engine/bin/generate.mjs <spec.json> <outDir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createValidator, generate, SpecError } from "../src/generate.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

function loadFramework(framework) {
  const dir = join(repoRoot, "templates", framework);
  return {
    config: readJson(join(dir, "framework.json")),
    manifest: readJson(join(dir, "manifest.json")),
    readTemplate: (path) => readFileSync(join(dir, "files", path), "utf8"),
  };
}

const [specPath, outDir] = process.argv.slice(2);
if (!specPath || !outDir) {
  console.error("Usage: node engine/bin/generate.mjs <spec.json> <outDir>");
  process.exit(2);
}

try {
  const validate = createValidator(readJson(join(repoRoot, "spec/schemas/backend-1.0.schema.json")));
  const files = await generate(readJson(specPath), { validate, loadFramework });
  for (const file of files) {
    const target = join(outDir, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
  }
  console.log(`Generated ${files.length} files in ${outDir}`);
} catch (error) {
  console.error(error instanceof SpecError ? error.message : error.stack);
  process.exit(1);
}
