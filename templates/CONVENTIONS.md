# Template conventions

Every backend template follows these rules, so projects from different frameworks behave the same.

## Names

| Where | Style | Example |
|---|---|---|
| Spec (JSON input) | Entities in PascalCase, fields in camelCase | `Product`, `releasedOn` |
| Code | The language's own convention | Python: `released_on` |
| Database tables | snake_case, plural | `products` |
| Database columns | snake_case | `released_on` |
| Foreign keys | `<relation>_id` | `category_id` |
| API JSON bodies | camelCase, same as the spec | `{ "releasedOn": "2026-01-01" }` |
| Endpoint paths | kebab-case, plural | `/products`, `/order-items` |

## Plurals

When an entity has no `plural` in the spec, the normalizer derives it from the kebab-case name:

1. Ends in a consonant followed by `y`: replace `y` with `ies` (`category` → `categories`).
2. Ends in `s`, `x`, `z`, `ch` or `sh`: add `es` (`box` → `boxes`).
3. Otherwise: add `s` (`product` → `products`).

Irregular words (`person`, `child`) need `plural` in the spec.

## Decimals

- Default precision 12 and scale 2. Scale defaults to precision when precision is smaller than 2.
- Stored as an exact type (`NUMERIC`), never as a float.

## Deleting referenced entities

- Foreign keys use `ON DELETE RESTRICT`.
- Deleting an entity that others still reference returns `409 Conflict`.
- SQLite needs `PRAGMA foreign_keys = ON` on every connection, or the rule is silently skipped.

## Errors

| Status | When |
|---|---|
| 404 | The id does not exist |
| 409 | Unique value already taken, or the entity is still referenced |
| 422 | The request body fails validation |
