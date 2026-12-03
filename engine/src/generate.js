import { describeErrors } from "./errors.js";
import { normalize } from "./normalize.js";
import { renderProject } from "./render.js";
import { modelIssues, specIssues } from "./semantic.js";

// issues: [{ path, message }] ready to show to a person.
export class SpecError extends Error {
  constructor(issues) {
    super(`Invalid spec:\n${issues.map((i) => `  ${i.path} ${i.message}`).join("\n")}`);
    this.issues = issues;
  }
}

// Templates may lag behind the schema, so each framework lists what it can generate.
export function unsupportedIssues(spec, config) {
  const { supports, framework } = config;
  if (!supports) return [];
  const issues = [];
  const database = spec.database ?? "none";
  if (!supports.database.includes(database)) {
    issues.push({ path: "/database", message: `"${database}" is not supported by ${framework} yet` });
  }
  (spec.modules ?? []).forEach((module, index) => {
    if (!supports.modules.includes(module)) {
      issues.push({ path: `/modules/${index}`, message: `"${module}" is not supported by ${framework} yet` });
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
