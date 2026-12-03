#!/usr/bin/env node
// Enforces the automatable part of CODING_GUIDELINES.md.
import { readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_COMMENT_LINES = 3;
const MAX_COMMENT_LENGTH = 120;
const IGNORE_MARK = "guidelines-ignore";

const SKIP_DIRS = new Set([".git", "node_modules", "dist", ".astro", "__pycache__", ".venv", "target", "build"]);
// The checker and its tests hold Spanish words on purpose.
const SKIP_PATHS = ["tools/check-guidelines.mjs", "tools/test/"];

const SLASH_COMMENTS = new Set([
  ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".svelte", ".astro",
  ".java", ".kt", ".php", ".rs", ".go", ".cs", ".css", ".scss",
]);
const HASH_COMMENTS = new Set([".py", ".yml", ".yaml", ".toml", ".sh", ".cfg", ".ini"]);
const HASH_COMMENT_FILES = new Set(["Dockerfile", ".gitignore", ".dockerignore", ".env.example"]);
const TEXT_ONLY = new Set([".json", ".html", ".hbs", ".mustache", ".tmpl", ".tpl", ".j2", ".ejs", ".sql", ".xml"]);

const SPANISH_CHARS = /[áéíóúüñÁÉÍÓÚÜÑ¿¡]/;

// Common Spanish words that are not English words or usual code abbreviations.
const SPANISH_WORDS = new Set([
  "para", "porque", "cuando", "donde", "pero", "tambien", "aqui", "ahora", "entonces", "mientras",
  "desde", "hasta", "segun", "como", "cada", "todos", "todas", "sino",
  "esto", "este", "esta", "estos", "estas", "ese", "esa", "eso",
  "los", "las", "una", "unos", "unas", "que", "muy", "hay",
  "debe", "deben", "deberia", "puede", "pueden", "tiene", "tienen", "hace", "hacer",
  "crear", "obtener", "guardar", "eliminar", "borrar", "actualizar", "buscar", "probar", "rechaza", "acepta",
  "usuario", "usuarios", "nombre", "nombres", "precio", "cantidad", "lista", "valor", "valores",
  "datos", "archivo", "archivos", "carpeta", "funcion", "clase", "entidad", "entidades", "campo", "campos",
  "tabla", "respuesta", "solicitud", "mensaje", "fecha", "codigo", "correo", "contrasena",
  "producto", "productos", "categoria", "pedido", "cliente", "clientes", "prueba", "pruebas",
  "invalido", "valido", "verdadero", "falso", "vacio", "nuevo", "nueva",
]);

function commentStyle(path) {
  const ext = extname(path);
  if (SLASH_COMMENTS.has(ext)) return "slash";
  if (HASH_COMMENTS.has(ext) || HASH_COMMENT_FILES.has(basename(path))) return "hash";
  if (TEXT_ONLY.has(ext)) return "none";
  return null;
}

export function isChecked(path) {
  return commentStyle(path) !== null;
}

export function splitWords(line) {
  return (line.match(/[A-Za-z]+/g) ?? [])
    .flatMap((token) => token.replace(/([a-z])([A-Z])/g, "$1 $2").split(" "))
    .map((word) => word.toLowerCase());
}

function isLineComment(trimmed, style) {
  if (style === "slash") return trimmed.startsWith("//");
  if (style === "hash") return trimmed.startsWith("#") && !trimmed.startsWith("#!");
  return false;
}

export function checkText(path, text) {
  const style = commentStyle(path);
  const lines = text.split(/\r?\n/);
  const problems = [];
  const report = (index, rule, message) => problems.push({ line: index + 1, rule, message });

  lines.forEach((line, i) => {
    if (line.includes(IGNORE_MARK)) return;
    if (SPANISH_CHARS.test(line)) {
      report(i, "english-only", "accented or Spanish-only character");
      return;
    }
    const word = splitWords(line).find((w) => SPANISH_WORDS.has(w));
    if (word) report(i, "english-only", `Spanish word "${word}"`);
  });

  if (style !== "slash" && style !== "hash") return problems;

  let runStart = -1;
  const closeRun = (end) => {
    if (runStart >= 0 && end - runStart > MAX_COMMENT_LINES) {
      report(runStart, "short-comments", `comment block of ${end - runStart} lines (max ${MAX_COMMENT_LINES})`);
    }
    runStart = -1;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (style === "slash" && trimmed.startsWith("/*")) {
      closeRun(i);
      let end = i;
      while (end < lines.length && !lines[end].includes("*/")) end++;
      const length = Math.min(end, lines.length - 1) - i + 1;
      if (length > MAX_COMMENT_LINES) {
        report(i, "short-comments", `comment block of ${length} lines (max ${MAX_COMMENT_LINES})`);
      }
      i = end;
      continue;
    }

    if (isLineComment(trimmed, style)) {
      if (runStart < 0) runStart = i;
      if (trimmed.length > MAX_COMMENT_LENGTH && !trimmed.includes(IGNORE_MARK)) {
        report(i, "short-comments", `comment line of ${trimmed.length} characters (max ${MAX_COMMENT_LENGTH})`);
      }
    } else {
      closeRun(i);
    }
  }
  closeRun(lines.length);

  return problems;
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

export function checkTree(root) {
  const problems = [];
  for (const file of walk(root)) {
    const rel = relative(root, file).split("\\").join("/");
    if (SKIP_PATHS.some((p) => rel.startsWith(p)) || !isChecked(rel)) continue;
    for (const problem of checkText(rel, readFileSync(file, "utf8"))) {
      problems.push({ file: rel, ...problem });
    }
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? ".");
  const problems = checkTree(root);
  for (const p of problems) console.log(`${p.file}:${p.line}  ${p.rule}  ${p.message}`);
  console.log(problems.length ? `\n${problems.length} problem(s) found.` : "Guidelines check passed.");
  process.exit(problems.length ? 1 : 0);
}
