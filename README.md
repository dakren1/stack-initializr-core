# stack-initializr-core

Specs, template engine and framework templates used by [stack-initializr](https://github.com/dakren1/stack-initializr) to generate starter projects from a JSON description.

## Layout

| Folder | Contents |
|---|---|
| `spec/` | JSON Schemas for each project type, examples and schema tests |
| `engine/` | Normalizer that turns a spec into the model templates read |
| `templates/` | Framework templates (FastAPI first), their type mappings (`framework.json`) and the [conventions](templates/CONVENTIONS.md) they share |

## Run the spec tests

```sh
cd spec
npm install
npm test
```

## License

- Everything in this repository is under the [MIT License](LICENSE), except `templates/`.
- `templates/` is under [MIT No Attribution](templates/LICENSE) (MIT-0).
- **The code you generate is yours.** Use and license it however you want, with no attribution required.
