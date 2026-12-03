# Coding guidelines

These rules apply to all code in this repository, including the templates and the code they generate.

## Language

- Write all identifiers in English: variables, functions, classes, files and folders.
- Write all code comments in English.
- Write tests in English: test names, descriptions, assertion messages and fixtures.

## Comments

- Keep comments short and focused: one line when possible.
- Explain why, not what. Do not restate what the code already says.
- Do not write long explanations, history or tutorials in comments. Put those in the docs.

```js
// Good
// strictRequired is off: if/then rules name properties declared in the parent.

// Bad
// Here we create the validator. We use Ajv because it is the most popular
// JSON Schema library and it supports draft 2020-12, which we need because...
```

## Enforcement

Run the checker before every commit:

```sh
node tools/check-guidelines.mjs
```

It fails on:

- Spanish words or accented letters in code, comments, strings or test names.
- Comment blocks longer than 3 lines.
- Comment lines longer than 120 characters.

CI runs the same check on every push and pull request. A change that fails it is not accepted.

The checker cannot judge whether a comment explains why instead of what. Reviewers check that by hand.

To allow a line on purpose, add `guidelines-ignore` in a comment on that line.
