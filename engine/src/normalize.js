import { cases, kebab, pascal, pluralize, snake } from "./names.js";

const DEFAULT_MAX_LENGTH = 255;
export const DEFAULT_PRECISION = 12;
const DEFAULT_SCALE = 2;
const DEFAULT_ID_TYPE = { sql: "long", mongodb: "objectId" };

// Adds first/last flags because Mustache has no way to detect them.
function withPosition(items) {
  return items.map((item, i) => ({ ...item, first: i === 0, last: i === items.length - 1 }));
}

function fillPlaceholders(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

function resolveType(mapping, values) {
  return {
    lang: fillPlaceholders(mapping.lang, values),
    column: fillPlaceholders(mapping.column, values),
    imports: mapping.imports ?? [],
  };
}

function formatLiteral(value, config) {
  if (typeof value === "boolean") return config.literals[String(value)];
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

const NEUTRAL_TYPES = ["string", "text", "integer", "long", "decimal", "boolean", "date", "datetime", "uuid", "enum"];

// One flag per neutral type (isString, isDecimal...) since Mustache cannot compare values.
function typeFlags(type) {
  return Object.fromEntries(NEUTRAL_TYPES.map((t) => [`is${pascal(t)}`, t === type]));
}

function normalizeField(field, entityName, config) {
  const values = { enumClass: `${pascal(entityName)}${pascal(field.name)}` };
  if (field.type === "string") values.maxLength = field.maxLength ?? DEFAULT_MAX_LENGTH;
  if (field.type === "decimal") {
    values.precision = field.precision ?? DEFAULT_PRECISION;
    values.scale = field.scale ?? Math.min(DEFAULT_SCALE, values.precision);
  }

  const mapping = config.types[field.type];
  if (!mapping) throw new Error(`Framework ${config.framework} has no mapping for type ${field.type}`);

  const constraints = ["maxLength", "min", "max", "precision", "scale"]
    .filter((key) => (values[key] ?? field[key]) !== undefined && config.constraints[key])
    .map((key) => ({ name: config.constraints[key], value: String(values[key] ?? field[key]) }));

  const required = field.required ?? false;
  const hasDefault = field.default !== undefined;

  return {
    ...cases(field.name),
    type: field.type,
    required,
    optional: !required,
    unique: field.unique ?? false,
    hasDefault,
    defaultLiteral: hasDefault ? formatLiteral(field.default, config) : null,
    ...typeFlags(field.type),
    enumClass: field.type === "enum" ? values.enumClass : null,
    enumValues: withPosition((field.values ?? []).map((value) => ({ value }))),
    maxLength: values.maxLength ?? null,
    precision: values.precision ?? null,
    scale: values.scale ?? null,
    constraints: withPosition(constraints),
    hasConstraints: constraints.length > 0,
    ...resolveType(mapping, values),
  };
}

function entityNames(entity) {
  const plural = entity.plural ?? pluralize(kebab(entity.name));
  return { ...cases(entity.name), plural: cases(plural), table: snake(plural), path: `/${kebab(plural)}` };
}

function resolveId(entity, spec, config) {
  const isMongo = spec.database === "mongodb";
  const idType = entity.idType ?? (isMongo ? DEFAULT_ID_TYPE.mongodb : DEFAULT_ID_TYPE.sql);
  const idMapping = config.idTypes[idType];
  if (!idMapping) throw new Error(`Framework ${config.framework} has no mapping for id type ${idType}`);
  return {
    type: idType,
    isLong: idType === "long",
    isUuid: idType === "uuid",
    isObjectId: idType === "objectId",
    ...resolveType(idMapping, {}),
  };
}

function normalizeEntity(entity, config, namesByEntity, idByEntity) {
  const fields = entity.fields.map((f) => normalizeField(f, entity.name, config));
  const relations = (entity.relations ?? []).map((relation) => {
    const target = { ...namesByEntity.get(relation.target), id: idByEntity.get(relation.target) };
    const required = relation.required ?? false;
    return {
      ...cases(relation.name),
      target,
      required,
      optional: !required,
      foreignKey: `${snake(relation.name)}_id`,
      foreignKeyCamel: `${cases(relation.name).camel}Id`,
    };
  });

  const id = idByEntity.get(entity.name);
  const imports = [...new Set([...id.imports, ...fields.flatMap((f) => f.imports)])].sort();

  return {
    ...namesByEntity.get(entity.name),
    id,
    fields: withPosition(fields),
    relations: withPosition(relations),
    hasRelations: relations.length > 0,
    enums: fields.filter((f) => f.isEnum),
    hasEnums: fields.some((f) => f.isEnum),
    imports: imports.map((line) => ({ line })),
  };
}

// The inverse side of each manyToOne, named after the source plural.
function addInverseRelations(entities) {
  for (const source of entities) {
    for (const relation of source.relations) {
      const target = entities.find((e) => e.pascal === relation.target.pascal);
      const sameTarget = source.relations.filter((r) => r.target.pascal === relation.target.pascal);
      const name = sameTarget.length > 1 ? `${relation.camel}${source.plural.pascal}` : source.plural.camel;
      // The owner side needs the inverse name for back_populates.
      relation.inverse = cases(name);
      target.inverseRelations.push({
        ...cases(name),
        source: entityNamesOnly(source),
        relation: relation.camel,
        relationSnake: relation.snake,
        foreignKey: relation.foreignKey,
        foreignKeyCamel: relation.foreignKeyCamel,
        required: relation.required,
      });
    }
  }
  for (const entity of entities) {
    entity.inverseRelations = withPosition(entity.inverseRelations);
    entity.hasInverseRelations = entity.inverseRelations.length > 0;
  }
}

function entityNamesOnly(entity) {
  const { pascal, camel, snake, kebab, title, plural, table, path } = entity;
  return { pascal, camel, snake, kebab, title, plural, table, path };
}

function moduleFlags(modules) {
  return Object.fromEntries(modules.map((m) => [cases(m).camel, true]));
}

// Turns a valid spec into a model where templates only read values.
export function normalize(spec, config) {
  const namesByEntity = new Map((spec.entities ?? []).map((e) => [e.name, entityNames(e)]));
  const idByEntity = new Map((spec.entities ?? []).map((e) => [e.name, resolveId(e, spec, config)]));
  const entities = (spec.entities ?? []).map((e) => ({
    ...normalizeEntity(e, config, namesByEntity, idByEntity),
    inverseRelations: [],
  }));
  addInverseRelations(entities);

  const modules = spec.modules ?? [];
  const name = cases(spec.name);
  return {
    specVersion: spec.specVersion,
    framework: spec.framework,
    language: spec.language ?? config.defaults.language,
    build: spec.build ?? config.defaults.build,
    architecture: spec.architecture ?? config.defaults.architecture,
    database: spec.database ?? "none",
    isSqlite: spec.database === "sqlite",
    isPostgres: spec.database === "postgres",
    isMysql: spec.database === "mysql",
    isMongodb: spec.database === "mongodb",
    isSql: ["sqlite", "postgres", "mysql"].includes(spec.database),
    project: { ...name, name: spec.name, package: spec.package ?? name.snake, description: spec.description ?? "" },
    modules: moduleFlags(modules),
    entities: withPosition(entities),
    hasEntities: entities.length > 0,
  };
}
