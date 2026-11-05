#!/usr/bin/env node
// Minimal MCP server: every .md file in the prompts folder becomes an MCP prompt.
// Files are re-read on every request, so adding/editing a prompt needs no restart.
// Each prompt is also reachable through the `get_prompt` tool, for clients that
// support MCP tools but don't surface MCP prompts.

import { readdir, readFile } from "node:fs/promises";
import { watch, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  ListToolsRequestSchema,
  CallToolRequestSchema,
  McpError,
  ErrorCode,
} from "@modelcontextprotocol/sdk/types.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PROMPTS_DIR = path.resolve(process.env.PROMPTS_DIR ?? path.join(here, "prompts"));

const log = (...args) => console.error("[prompt-library]", ...args); // stdout is the MCP channel

// ---------- Loading prompts ----------

const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const PLACEHOLDER = /\{\{\s*([A-Za-z_][\w-]*)\s*\}\}/g;

function parsePromptFile(file, raw) {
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

async function loadPrompts() {
  if (!existsSync(PROMPTS_DIR)) {
    log(`prompts folder not found: ${PROMPTS_DIR}`);
    return new Map();
  }
  const entries = await readdir(PROMPTS_DIR, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".md"))
    .map((e) => path.join(e.parentPath ?? e.path, e.name))
    .filter((f) => !path.basename(f).startsWith("_")) // _drafts.md etc. are ignored
    .sort();

  const prompts = new Map();
  for (const file of files) {
    try {
      const prompt = parsePromptFile(file, await readFile(file, "utf8"));
      if (prompts.has(prompt.name)) {
        log(`duplicate prompt name "${prompt.name}" in ${file}; keeping ${prompts.get(prompt.name).file}`);
        continue;
      }
      prompts.set(prompt.name, prompt);
    } catch (err) {
      log(`skipping ${file}: ${err.message}`);
    }
  }
  return prompts;
}

function render(prompt, values = {}) {
  const missing = prompt.arguments
    .filter((a) => a.required && !String(values[a.name] ?? "").trim())
    .map((a) => a.name);
  if (missing.length) {
    throw new McpError(ErrorCode.InvalidParams, `Missing required argument(s): ${missing.join(", ")}`);
  }
  return prompt.body.replace(PLACEHOLDER, (_, argName) => String(values[argName] ?? ""));
}

async function getPromptOrThrow(name) {
  const prompt = (await loadPrompts()).get(name);
  if (!prompt) throw new McpError(ErrorCode.InvalidParams, `Unknown prompt: ${name}`);
  return prompt;
}

// ---------- MCP server ----------

const server = new Server(
  { name: "prompt-library", version: "0.1.0" },
  { capabilities: { prompts: { listChanged: true }, tools: {} } },
);

server.setRequestHandler(ListPromptsRequestSchema, async () => ({
  prompts: [...(await loadPrompts()).values()].map(({ name, title, description, arguments: args }) => ({
    name,
    title,
    description,
    arguments: args,
  })),
}));

server.setRequestHandler(GetPromptRequestSchema, async (req) => {
  const prompt = await getPromptOrThrow(req.params.name);
  return {
    description: prompt.description,
    messages: [{ role: "user", content: { type: "text", text: render(prompt, req.params.arguments) } }],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_prompts",
      description:
        "List the prompts in the user's prompt library, with their descriptions and arguments, " +
        "and the folder path where prompt files live (new prompts are added as <name>.md there).",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
    },
    {
      name: "get_prompt",
      description:
        "Fetch a prompt from the user's prompt library by name, filled in with the given arguments. " +
        "Follow the returned prompt as if the user had typed it.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Prompt name (see list_prompts)." },
          arguments: {
            type: "object",
            description: "Values for the prompt's arguments.",
            additionalProperties: { type: "string" },
          },
        },
        required: ["name"],
      },
      annotations: { readOnlyHint: true },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const text = (t) => ({ content: [{ type: "text", text: t }] });
  try {
    if (req.params.name === "list_prompts") {
      const prompts = [...(await loadPrompts()).values()];
      if (!prompts.length) return text(`Prompts folder: ${PROMPTS_DIR}\n\nNo prompts found.`);
      return text(
        `Prompts folder: ${PROMPTS_DIR}\n\n` +
        prompts
          .map((p) => {
            const args = p.arguments.map((a) => (a.required ? a.name : `${a.name}?`)).join(", ");
            return `- ${p.name}${args ? ` (${args})` : ""}${p.description ? `: ${p.description}` : ""}`;
          })
          .join("\n"),
      );
    }
    if (req.params.name === "get_prompt") {
      const { name, arguments: values } = req.params.arguments ?? {};
      const prompt = await getPromptOrThrow(name);
      return text(render(prompt, values));
    }
    throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${req.params.name}`);
  } catch (err) {
    return { ...text(err.message), isError: true };
  }
});

// Tell clients when the prompt list changes (clients that support it refresh their menus).
function watchPrompts() {
  if (!existsSync(PROMPTS_DIR)) return;
  let timer;
  try {
    watch(PROMPTS_DIR, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => server.sendPromptListChanged().catch(() => {}), 250);
    }).on("error", (err) => log(`file watch stopped: ${err.message}`));
  } catch (err) {
    log(`file watching unavailable: ${err.message}`);
  }
}

await server.connect(new StdioServerTransport());
watchPrompts();
log(`serving prompts from ${PROMPTS_DIR}`);
