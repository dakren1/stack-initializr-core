import { issue } from "./issues.js";

const LIMIT_CODES = {
  maxLength: "too-long",
  minLength: "too-short",
  maximum: "too-large",
  minimum: "too-small",
  maxItems: "too-many-items",
  minItems: "too-few-items",
};

// Turns one Ajv error into a coded issue a person can act on.
function describe(error) {
  const { keyword, params, message } = error;
  const path = error.instancePath || "/";
  if (keyword === "additionalProperties") return issue(path, "unknown-field", { field: params.additionalProperty });
  if (keyword === "required") return issue(path, "missing-field", { field: params.missingProperty });
  if (keyword === "enum") return issue(path, "not-in-list", { values: params.allowedValues.map((v) => JSON.stringify(v)).join(", ") });
  if (keyword === "const") return issue(path, "must-equal", { value: JSON.stringify(params.allowedValue) });
  if (keyword === "type") return issue(path, "wrong-type", { type: [params.type].flat().join(" or ") });
  if (keyword === "pattern") return issue(path, "bad-format", { pattern: params.pattern });
  if (LIMIT_CODES[keyword]) return issue(path, LIMIT_CODES[keyword], { limit: params.limit });
  if (keyword === "uniqueItems") return issue(path, "repeated-items", { first: params.j, second: params.i });
  if (keyword === "not") return issue(path, "not-allowed");
  return issue(path, "schema-rule", { detail: message });
}

// "if" errors only repeat the failing "then" or "else" error, so they are dropped.
export function describeErrors(errors) {
  const seen = new Set();
  const issues = [];
  for (const error of errors ?? []) {
    if (error.keyword === "if") continue;
    const found = describe(error);
    const key = `${found.path} ${found.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push(found);
  }
  return issues;
}
