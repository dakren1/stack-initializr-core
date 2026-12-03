import { kebab, pluralize, snake } from "./names.js";
import { DEFAULT_PRECISION } from "./normalize.js";

// Rules the JSON Schema cannot express. Each issue is { path, message }.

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
    issues.push({ path: `${path}/default`, message: `must be one of the field values` });
  }
  if (field.type === "decimal" && field.scale !== undefined && field.scale > (field.precision ?? DEFAULT_PRECISION)) {
    issues.push({ path: `${path}/scale`, message: "must not be greater than precision" });
  }
  if (field.min !== undefined && field.max !== undefined && field.min > field.max) {
    issues.push({ path: `${path}/min`, message: "must not be greater than max" });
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
    if (reserved.has(snake(name))) issues.push({ path, message: `"${name}" is a reserved word in ${config.framework}` });
  };

  checkReserved(spec.package ?? snake(spec.name), spec.package ? "/package" : "/name");

  for (const dup of duplicates(entities, (e) => snake(e.name))) {
    issues.push({ path: `/entities/${dup.index}/name`, message: `repeats the entity "${entities[dup.first].name}"` });
  }
  for (const dup of duplicates(entities, (e) => snake(e.plural ?? pluralize(kebab(e.name))))) {
    issues.push({ path: `/entities/${dup.index}`, message: `has the same plural "${dup.value}" as entity "${entities[dup.first].name}"` });
  }

  entities.forEach((entity, i) => {
    const base = `/entities/${i}`;
    if (reservedEntities.has(entity.name)) {
      issues.push({ path: `${base}/name`, message: `"${entity.name}" is a reserved name in ${config.framework}` });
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
        issues.push({ path: `${path}/target`, message: `"${relation.target}" is not an entity in this spec` });
      }
    });
  });
  return issues;
}

// Name clashes inside one entity, including the generated foreign keys and inverse lists.
export function modelIssues(model) {
  const issues = [];
  model.entities.forEach((entity, i) => {
    const names = [
      { name: "id", what: "the id" },
      ...entity.fields.map((f) => ({ name: f.snake, what: `field "${f.camel}"` })),
      ...entity.relations.map((r) => ({ name: r.snake, what: `relation "${r.camel}"` })),
      ...entity.relations.map((r) => ({ name: r.foreignKey, what: `the foreign key of relation "${r.camel}"` })),
      ...entity.inverseRelations.map((r) => ({
        name: r.snake,
        what: `the list "${r.camel}" generated from ${r.source.pascal}.${r.relation}`,
      })),
    ];
    for (const dup of duplicates(names, (n) => n.name)) {
      const first = names[dup.first];
      const message = `${first.what} and ${names[dup.index].what} both become "${dup.value}"; rename one`;
      issues.push({ path: `/entities/${i}`, message });
    }
  });
  return issues;
}
