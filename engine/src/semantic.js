import { kebab, pluralize, snake } from "./names.js";
import { issue } from "./issues.js";
import { DEFAULT_PRECISION } from "./normalize.js";

// Rules the JSON Schema cannot express. Each issue comes from issue() in issues.js.

function duplicates(items, key) {
  const seen = new Map();
  const found = [];
  items.forEach((item, index) => {
    const value = key(item);
    if (seen.has(value)) found.push({ index, first: seen.get(value), value });
    else seen.set(value, index);
  });
  return found;
}

function fieldIssues(field, path) {
  const issues = [];
  if (field.type === "enum" && field.default !== undefined && !field.values.includes(field.default)) {
    issues.push(issue(`${path}/default`, "default-not-in-values"));
  }
  if (field.type === "decimal" && field.scale !== undefined && field.scale > (field.precision ?? DEFAULT_PRECISION)) {
    issues.push(issue(`${path}/scale`, "scale-over-precision"));
  }
  if (field.min !== undefined && field.max !== undefined && field.min > field.max) {
    issues.push(issue(`${path}/min`, "min-over-max"));
  }
  return issues;
}

// Checks that need the whole spec; they run before normalizing.
export function specIssues(spec, config) {
  const issues = [];
  const entities = spec.entities ?? [];
  const reserved = new Set(config.reserved?.names ?? []);
  const reservedEntities = new Set(config.reserved?.entities ?? []);
  const entityNames = new Set(entities.map((e) => e.name));
  const checkReserved = (name, path) => {
    if (reserved.has(snake(name))) issues.push(issue(path, "reserved-word", { name, framework: config.framework }));
  };

  checkReserved(spec.package ?? snake(spec.name), spec.package ? "/package" : "/name");

  for (const dup of duplicates(entities, (e) => snake(e.name))) {
    issues.push(issue(`/entities/${dup.index}/name`, "repeated-entity", { name: entities[dup.first].name }));
  }
  for (const dup of duplicates(entities, (e) => snake(e.plural ?? pluralize(kebab(e.name))))) {
    issues.push(
      issue(`/entities/${dup.index}`, "repeated-plural", { plural: dup.value, name: entities[dup.first].name }),
    );
  }

  entities.forEach((entity, i) => {
    const base = `/entities/${i}`;
    if (reservedEntities.has(entity.name)) {
      issues.push(issue(`${base}/name`, "reserved-name", { name: entity.name, framework: config.framework }));
    } else {
      checkReserved(entity.name, `${base}/name`);
    }
    entity.fields.forEach((field, j) => {
      checkReserved(field.name, `${base}/fields/${j}/name`);
      issues.push(...fieldIssues(field, `${base}/fields/${j}`));
    });
    (entity.relations ?? []).forEach((relation, j) => {
      const path = `${base}/relations/${j}`;
      checkReserved(relation.name, `${path}/name`);
      if (!entityNames.has(relation.target)) {
        issues.push(issue(`${path}/target`, "unknown-target", { target: relation.target }));
      }
    });
  });
  return issues;
}

const part = (code, params = {}) => ({ code, params });

// Name clashes inside one entity, including the generated foreign keys and inverse lists.
export function modelIssues(model) {
  const issues = [];
  model.entities.forEach((entity, i) => {
    const names = [
      { name: "id", what: part("part-id") },
      ...entity.fields.map((f) => ({ name: f.snake, what: part("part-field", { name: f.camel }) })),
      ...entity.relations.map((r) => ({ name: r.snake, what: part("part-relation", { name: r.camel }) })),
      ...entity.relations.map((r) => ({ name: r.foreignKey, what: part("part-foreign-key", { relation: r.camel }) })),
      ...entity.inverseRelations.map((r) => ({
        name: r.snake,
        what: part("part-inverse", { name: r.camel, source: r.source.pascal, relation: r.relation }),
      })),
    ];
    for (const dup of duplicates(names, (n) => n.name)) {
      const params = { first: names[dup.first].what, second: names[dup.index].what, name: dup.value };
      issues.push(issue(`/entities/${i}`, "name-clash", params));
    }
  });
  return issues;
}
