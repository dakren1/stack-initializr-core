import { describeErrors } from "./errors.js";
import { SpecError, issue } from "./issues.js";
import { normalize } from "./normalize.js";
import { renderProject } from "./render.js";
import { modelIssues, specIssues } from "./semantic.js";

export { SpecError };

// Templates may lag behind the schema, so each framework lists what it can generate.
export function unsupportedIssues(spec, config) {
  const { supports, framework } = config;
  if (!supports) return [];
  const issues = [];
  const database = spec.database ?? "none";
  if (!supports.database.includes(database)) {
    issues.push(issue("/database", "unsupported", { value: database, framework }));
  }
  (spec.modules ?? []).forEach((module, index) => {
    if (!supports.modules.includes(module)) {
      issues.push(issue(`/modules/${index}`, "unsupported", { value: module, framework }));
    }
  });
  return issues;
}

// Same pipeline for the CLI, the web and the future MCP; only file access differs.
export async function generate(spec, { validate, loadFramework }) {
  if (!validate(spec)) throw new SpecError(describeErrors(validate.errors));
  const { config, manifest, readTemplate } = await loadFramework(spec.framework);
  const issues = [...unsupportedIssues(spec, config), ...specIssues(spec, config)];
  if (issues.length) throw new SpecError(issues);
  const model = normalize(spec, config);
  const clashes = modelIssues(model);
  if (clashes.length) throw new SpecError(clashes);
  return renderProject(model, manifest, readTemplate);
}
