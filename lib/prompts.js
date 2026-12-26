// Finding, parsing and rendering prompt files. server.js wires these into MCP.

import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";

const FRONTMATTER = /^---\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/; // the block may be empty
const ARGUMENT_NAME = /^[A-Za-z_][\w-]*$/;
export const PLACEHOLDER = /\{\{\s*([A-Za-z_][\w-]*)\s*\}\}/g;

/**
 * The folders prompts are read from.
 * - public: PROMPTS_DIR, or <root>/prompts.
 * - private: PRIVATE_PROMPTS_DIR, or <root>/prompts-private (gitignored). It's optional: a
 *   missing folder is skipped, and it's checked again on every request.
 */
export function resolvePromptDirs(env, root) {
  const publicDir = path.resolve(env.PROMPTS_DIR || path.join(root, "prompts"));
  const privateDir = path.resolve(env.PRIVATE_PROMPTS_DIR || path.join(root, "prompts-private"));
  return { public: publicDir, private: privateDir === publicDir ? undefined : privateDir };
}

// The frontmatter's `arguments` list. Entries that can't work are reported rather than guessed at.
function parseArguments(list, warn) {
  if (list == null) return [];
  if (!Array.isArray(list)) {
    warn('"arguments" must be a list of "- name: ..." entries; ignoring it');
    return [];
  }
  const args = [];
  for (const entry of list) {
    const a = typeof entry === "string" ? { name: entry } : entry;
    if (!ARGUMENT_NAME.test(a?.name ?? "")) {
      warn(`ignoring argument ${JSON.stringify(a?.name ?? entry)}: a name has only letters, digits, _ and -`);
      continue;
    }
    if (a.required != null && typeof a.required !== "boolean") {
      warn(`argument "${a.name}": "required" must be true or false, so it's treated as optional`);
    }
    args.push({
      name: String(a.name),
      description: a.description ? String(a.description) : undefined,
      required: a.required === true,
    });
  }
  return args;
}

export function parsePromptFile(file, raw, warn = () => {}) {
  let meta = {};
  let body = raw.replace(/^\uFEFF/, "");
  const match = body.match(FRONTMATTER);
  if (match) {
    const block = match[1] ?? "";
    const parsed = parseYaml(block) ?? (block.trim() ? null : {});
    // Text between two "---" rules isn't frontmatter, so it stays in the prompt.
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      meta = parsed;
      body = body.slice(match[0].length);
    }
  }

  const name = (String(meta.name ?? "").trim() || path.basename(file).replace(/\.md$/i, "")).replace(/\s+/g, "-");

  // Declared arguments first, then any {{placeholder}} not declared (as optional).
  const args = parseArguments(meta.arguments, warn);
  const declared = new Set(args.map((a) => a.name));
  for (const [, argName] of body.matchAll(PLACEHOLDER)) {
    if (!declared.has(argName)) {
      declared.add(argName);
      args.push({ name: argName, required: false });
    }
  }

  return {
    name,
    title: meta.title ? String(meta.title) : undefined,
    description: meta.description ? String(meta.description) : undefined,
    arguments: args,
    body: body.trim(),
    file,
  };
}

// Skipped: files starting with "_" (drafts) or "." (such as macOS's "._" files), README.md (so a prompts folder can be its own git
// repo with a README), and anything inside a dot-folder such as .git or .github.
function isPromptFile(dir, file) {
  const base = path.basename(file);
  if (!base.toLowerCase().endsWith(".md") || /^[_.]/.test(base) || base.toLowerCase() === "readme.md") {
    return false;
  }
  return !path
    .relative(dir, path.dirname(file))
    .split(path.sep)
    .some((part) => part.startsWith("."));
}

async function promptFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath ?? e.path, e.name))
    .filter((f) => isPromptFile(dir, f))
    .sort();
}

/**
 * Loads every prompt from the public folder, then the private one. Names must be unique within
 * a folder (the first file wins). A private prompt with the same name as a public one replaces
 * it, so a personal version can shadow a shared one; the override is logged.
 * Returns a Map of name -> prompt, each with `private: boolean` and `path`, its file relative to its
 * folder. Files and folders that can't be read are logged, and added to `skipped` with the reason.
 */
export async function loadPrompts(dirs, log = () => {}, skipped = []) {
  const prompts = new Map();
  for (const [dir, isPrivate] of [
    [dirs.public, false],
    [dirs.private, true],
  ]) {
    if (!dir || !existsSync(dir)) {
      if (!isPrivate) log(`prompts folder not found: ${dir}`);
      continue;
    }
    const seen = new Set();
    const skip = (file, err) => {
      const reason = err.message.split("\n")[0];
      log(`skipping ${file}: ${reason}`);
      skipped.push({ file, reason });
    };
    let files;
    try {
      files = await promptFiles(dir);
    } catch (err) {
      skip(dir, err); // the other folder's prompts still load
      continue;
    }
    for (const file of files) {
      let prompt;
      try {
        const warn = (problem) => log(`${file}: ${problem}`);
        prompt = {
          ...parsePromptFile(file, await readFile(file, "utf8"), warn),
          private: isPrivate,
          path: path.relative(dir, file).split(path.sep).join("/"),
        };
      } catch (err) {
        skip(file, err);
        continue;
      }
      if (seen.has(prompt.name)) {
        log(`duplicate prompt name "${prompt.name}" in ${file}; keeping ${prompts.get(prompt.name).file}`);
        continue;
      }
      seen.add(prompt.name);
      if (isPrivate && prompts.has(prompt.name)) {
        log(`private prompt "${prompt.name}" (${file}) overrides ${prompts.get(prompt.name).file}`);
      }
      prompts.set(prompt.name, prompt);
    }
  }
  return prompts;
}

/** Fills a prompt's placeholders. Throws MissingArgumentsError naming any missing required ones. */
export function render(prompt, values) {
  const given = values ?? {};
  if (typeof given !== "object" || Array.isArray(given)) {
    throw new Error('arguments must be an object such as {"topic": "closures"}.');
  }
  const value = (name) => {
    const v = Object.hasOwn(given, name) ? (given[name] ?? "") : "";
    if (typeof v === "object") throw new Error(`Argument "${name}" must be text.`);
    return String(v);
  };
  const missing = prompt.arguments.filter((a) => a.required && !value(a.name).trim()).map((a) => a.name);
  if (missing.length) throw new MissingArgumentsError(missing);
  return prompt.body.replace(PLACEHOLDER, (_, argName) => value(argName));
}

export class MissingArgumentsError extends Error {
  constructor(names) {
    super(`Missing required argument(s): ${names.join(", ")}`);
    this.names = names;
  }
}
