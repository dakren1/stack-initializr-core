import Mustache from "mustache";

// Generated files are source code, not HTML.
const MUSTACHE_CONFIG = { escape: (text) => String(text) };

export function getPath(object, dotted) {
  return dotted.split(".").reduce((value, key) => (value == null ? undefined : value[key]), object);
}

// Output paths come from user input, so they must stay inside the project.
export function assertSafePath(path) {
  const segments = path.split("/");
  const unsafe =
    path.length === 0 ||
    path.startsWith("/") ||
    path.includes("\\") ||
    /^[A-Za-z]:/.test(path) ||
    segments.some((s) => s === "" || s === "." || s === "..");
  if (unsafe) throw new Error(`Unsafe output path: "${path}"`);
}

// "when" is one dotted path or a list of them that must all be truthy.
function isWanted(model, when) {
  if (!when) return true;
  return [].concat(when).every((path) => getPath(model, path));
}

function views(model, entry) {
  if (!entry.each) return [model];
  if (entry.each !== "entities") throw new Error(`Unsupported "each": ${entry.each}`);
  return model.entities.map((entity) => ({ ...model, entity }));
}

// readTemplate(path) returns the template text; it may be async (browser fetch).
export async function renderProject(model, manifest, readTemplate) {
  const files = [];
  const seen = new Set();

  for (const entry of manifest.files) {
    if (!isWanted(model, entry.when)) continue;
    const template = await readTemplate(entry.template);

    for (const view of views(model, entry)) {
      const path = Mustache.render(entry.output, view, {}, MUSTACHE_CONFIG);
      assertSafePath(path);
      if (seen.has(path)) throw new Error(`Two manifest entries write "${path}"`);
      seen.add(path);
      files.push({ path, content: Mustache.render(template, view, {}, MUSTACHE_CONFIG) });
    }
  }
  return files;
}
