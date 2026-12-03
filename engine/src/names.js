// Splits PascalCase, camelCase, kebab-case or snake_case into lowercase words.
export function words(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

const capitalize = (w) => w.charAt(0).toUpperCase() + w.slice(1);

export const pascal = (name) => words(name).map(capitalize).join("");
export const camel = (name) => words(name).map((w, i) => (i === 0 ? w : capitalize(w))).join("");
export const snake = (name) => words(name).join("_");
export const kebab = (name) => words(name).join("-");
export const title = (name) => words(name).map(capitalize).join(" ");

// Rules from templates/CONVENTIONS.md; irregular words come from the spec.
export function pluralize(word) {
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

// All casings of one name, ready for templates.
export function cases(name) {
  return { pascal: pascal(name), camel: camel(name), snake: snake(name), kebab: kebab(name), title: title(name) };
}
