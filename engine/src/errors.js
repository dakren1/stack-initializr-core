// Turns Ajv errors into short messages a person can act on.
function describe(error) {
  const { keyword, params, message } = error;
  if (keyword === "additionalProperties") return `has an unknown field "${params.additionalProperty}"`;
  if (keyword === "required") return `is missing the field "${params.missingProperty}"`;
  if (keyword === "enum") return `must be one of: ${params.allowedValues.map((v) => JSON.stringify(v)).join(", ")}`;
  if (keyword === "const") return `must be ${JSON.stringify(params.allowedValue)}`;
  return message;
}

// "if" errors only repeat the failing "then" or "else" error, so they are dropped.
export function describeErrors(errors) {
  const seen = new Set();
  const issues = [];
  for (const error of errors ?? []) {
    if (error.keyword === "if") continue;
    const issue = { path: error.instancePath || "/", message: describe(error) };
    const key = `${issue.path} ${issue.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push(issue);
  }
  return issues;
}
