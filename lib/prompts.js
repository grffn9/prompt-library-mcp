// Finding, parsing and rendering prompt files. server.js wires these into MCP.

import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";

const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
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

export function parsePromptFile(file, raw) {
  let meta = {};
  let body = raw.replace(/^﻿/, "");
  const match = raw.match(FRONTMATTER);
  if (match) {
    meta = parseYaml(match[1]) ?? {};
    body = raw.slice(match[0].length);
  }

  const name = String(meta.name ?? path.basename(file, ".md"))
    .trim()
    .replace(/\s+/g, "-");

  // Declared arguments first, then any {{placeholder}} not declared (as optional).
  const args = Array.isArray(meta.arguments)
    ? meta.arguments.map((a) => ({
        name: String(a.name),
        description: a.description ? String(a.description) : undefined,
        required: Boolean(a.required),
      }))
    : [];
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

// Skipped: files starting with "_" (drafts), README.md (so a prompts folder can be its own git
// repo with a README), and anything inside a dot-folder such as .git or .github.
function isPromptFile(dir, file) {
  const base = path.basename(file);
  if (!base.toLowerCase().endsWith(".md") || base.startsWith("_") || base.toLowerCase() === "readme.md") {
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
 * Returns a Map of name -> prompt, each with `private: boolean`.
 */
export async function loadPrompts(dirs, log = () => {}) {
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
    for (const file of await promptFiles(dir)) {
      let prompt;
      try {
        prompt = { ...parsePromptFile(file, await readFile(file, "utf8")), private: isPrivate };
      } catch (err) {
        log(`skipping ${file}: ${err.message}`);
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
export function render(prompt, values = {}) {
  const missing = prompt.arguments
    .filter((a) => a.required && !String(values[a.name] ?? "").trim())
    .map((a) => a.name);
  if (missing.length) throw new MissingArgumentsError(missing);
  return prompt.body.replace(PLACEHOLDER, (_, argName) => String(values[argName] ?? ""));
}

export class MissingArgumentsError extends Error {
  constructor(names) {
    super(`Missing required argument(s): ${names.join(", ")}`);
    this.names = names;
  }
}
