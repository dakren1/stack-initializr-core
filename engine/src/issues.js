// English text for each issue code. Other languages translate the same codes and {placeholders}.
export const MESSAGES = {
  "empty-text": "The text is empty.",
  "invalid-json": "This is not valid JSON: {detail}",
  "not-an-object": "The JSON must be an object.",

  "unknown-field": 'has an unknown field "{field}"',
  "missing-field": 'is missing the field "{field}"',
  "not-in-list": "must be one of: {values}",
  "must-equal": "must be {value}",
  "wrong-type": "must be of type {type}",
  "bad-format": "does not have the expected format {pattern}",
  "too-long": "must have at most {limit} characters",
  "too-short": "must have at least {limit} characters",
  "too-large": "must be at most {limit}",
  "too-small": "must be at least {limit}",
  "too-many-items": "must have at most {limit} items",
  "too-few-items": "must have at least {limit} items",
  "repeated-items": "has the same item twice (positions {first} and {second})",
  "not-allowed": "is not allowed with the other values",
  "schema-rule": "breaks a schema rule: {detail}",

  unsupported: '"{value}" is not supported by {framework} yet',
  "reserved-word": '"{name}" is a reserved word in {framework}',
  "reserved-name": '"{name}" is a reserved name in {framework}',
  "repeated-entity": 'repeats the entity "{name}"',
  "repeated-plural": 'has the same plural "{plural}" as entity "{name}"',
  "default-not-in-values": "must be one of the field values",
  "scale-over-precision": "must not be greater than precision",
  "min-over-max": "must not be greater than max",
  "unknown-target": '"{target}" is not an entity in this spec',
  "name-clash": '{first} and {second} both become "{name}"; rename one',

  "part-id": "the id",
  "part-field": 'field "{name}"',
  "part-relation": 'relation "{name}"',
  "part-foreign-key": 'the foreign key of relation "{relation}"',
  "part-inverse": 'the list "{name}" generated from {source}.{relation}',
};

// A param may itself be { code, params }, for messages built from parts.
export function formatMessage(code, params = {}, catalog = MESSAGES) {
  const template = catalog[code] ?? MESSAGES[code];
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const value = params[key];
    return value?.code ? formatMessage(value.code, value.params, catalog) : String(value);
  });
}

// issue: { path, code, params, message }; message is the English text for logs and the CLI.
export function issue(path, code, params = {}) {
  return { path, code, params, message: formatMessage(code, params) };
}

export class SpecError extends Error {
  constructor(issues) {
    super(`Invalid spec:\n${issues.map((i) => `  ${i.path} ${i.message}`).join("\n")}`);
    this.issues = issues;
  }
}
