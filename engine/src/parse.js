import { SpecError, issue } from "./issues.js";

// AI answers often wrap the JSON in a code fence or add text around it.
export function extractJson(text) {
  const fenced = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(text);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end < start) return text.trim();
  return text.slice(start, end + 1);
}

export function parseSpecText(text) {
  const json = extractJson(text);
  if (!json) throw new SpecError([issue("", "empty-text")]);
  let value;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new SpecError([issue("", "invalid-json", { detail: error.message })]);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new SpecError([issue("", "not-an-object")]);
  }
  return value;
}
