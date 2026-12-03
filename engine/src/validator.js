import Ajv2020 from "ajv/dist/2020.js";

// strictRequired is off: if/then rules name properties declared in the parent.
export const AJV_OPTIONS = { allErrors: true, strict: true, strictRequired: false };

// Compiles with new Function; the web uses a precompiled validator instead (strict CSP).
export function createValidator(schema) {
  return new Ajv2020(AJV_OPTIONS).compile(schema);
}
