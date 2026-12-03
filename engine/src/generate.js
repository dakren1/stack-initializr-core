import Ajv2020 from "ajv/dist/2020.js";
import { normalize } from "./normalize.js";
import { renderProject } from "./render.js";

export class SpecError extends Error {
  constructor(errors) {
    super(`Invalid spec:\n${errors.map((e) => `  ${e.instancePath || "/"} ${e.message}`).join("\n")}`);
    this.errors = errors;
  }
}

// strictRequired is off: if/then rules name properties declared in the parent.
export function createValidator(schema) {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
  return ajv.compile(schema);
}

// Same pipeline for the CLI, the web and the future MCP; only file access differs.
export async function generate(spec, { validate, loadFramework }) {
  if (!validate(spec)) throw new SpecError(validate.errors);
  const { config, manifest, readTemplate } = await loadFramework(spec.framework);
  const model = normalize(spec, config);
  return renderProject(model, manifest, readTemplate);
}
