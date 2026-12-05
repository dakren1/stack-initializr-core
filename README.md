# stack-initializr-core

Specs, template engine and framework templates used by [stack-initializr](https://github.com/dakren1/stack-initializr) to generate starter projects from a JSON description.

## Layout

| Folder | Contents |
|---|---|
| `spec/` | JSON Schemas for each project type, the AI prompt, examples and schema tests |
| `engine/` | Validates a spec (schema and semantic rules), builds the AI prompt, renders the templates and packs the ZIP |
| `templates/` | Framework templates (FastAPI, NestJS and Laravel), their type mappings (`framework.json`) and the [conventions](templates/CONVENTIONS.md) they share |

## Generate a project

```sh
cd engine && npm install && cd ..
node engine/bin/generate.mjs spec/examples/backend/fastapi-shop.json shop.zip
```

Use a folder path instead of `shop.zip` to get the files unpacked. The other examples in `spec/examples/backend/`
(`nestjs-*.json`, `laravel-*.json`) work the same way.

## Run the tests

```sh
cd spec && npm install && npm test
cd ../engine && npm test
```

## License

- Everything in this repository is under the [MIT License](LICENSE), except `templates/`.
- `templates/` is under [MIT No Attribution](templates/LICENSE) (MIT-0).
- **The code you generate is yours.** Use and license it however you want, with no attribution required.
