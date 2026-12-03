import Mustache from "mustache";

const MUSTACHE_CONFIG = { escape: (text) => String(text) };

// configs: framework.json objects; the prompt lists only what their templates support.
export function buildPrompt(template, { schema, example, configs, description = "" }) {
  const frameworks = configs.map((config) => ({
    name: config.framework,
    databases: config.supports.database.join(", "),
    modules: config.supports.modules.join(", "),
  }));
  const view = {
    schema: JSON.stringify(schema, null, 2),
    example: JSON.stringify(example, null, 2),
    frameworks,
    description: description.trim(),
  };
  return Mustache.render(template, view, {}, MUSTACHE_CONFIG);
}
