#!/usr/bin/env node
// Minimal MCP server: every .md file in the prompts folder (and in the optional private prompts
// folder) becomes an MCP prompt. Files are re-read on every request, so adding/editing a prompt
// needs no restart.
// Each prompt is also reachable through the `get_prompt` tool, for clients that
// support MCP tools but don't surface MCP prompts.

import { watch, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
import { loadPrompts as loadFrom, render as renderPrompt, resolvePromptDirs, MissingArgumentsError } from "./lib/prompts.js";
import { PrivateSync, syncMode } from "./lib/git-sync.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const DIRS = resolvePromptDirs(process.env, here);

const log = (...args) => console.error("[prompt-library]", ...args); // stdout is the MCP channel
const logged = new Set();
const logOnce = (msg) => {
  // Prompts are re-read on every request, so report each problem once, not on every call.
  if (!logged.has(msg)) {
    logged.add(msg);
    log(msg);
  }
};

// Git sync for the private folder (see lib/git-sync.js). It runs in the background, so a request
// never waits on the network: a pull lands on disk, and the next request reads it.
const sync = new PrivateSync(DIRS.private, { mode: syncMode(process.env.PROMPT_GIT_SYNC) });
let syncProblem = ""; // what the last sync reported; list_prompts shows it, as few people see stderr
const runSync = (options) =>
  sync
    .sync(options)
    .catch((err) => [`git sync failed: ${err.message}`])
    .then((warnings) => {
      const problem = warnings.join("; ");
      if (problem !== syncProblem) log(problem || "git sync works again");
      syncProblem = problem;
    });

const loadPrompts = (skipped) => {
  runSync();
  return loadFrom(DIRS, logOnce, skipped);
};

function render(prompt, values) {
  try {
    return renderPrompt(prompt, values);
  } catch (err) {
    if (err instanceof MissingArgumentsError) throw new McpError(ErrorCode.InvalidParams, err.message);
    throw err;
  }
}

async function getPromptOrThrow(name) {
  const skipped = [];
  const prompt = (await loadPrompts(skipped)).get(name);
  if (!prompt) {
    const bad = skipped.find((s) => path.basename(s.file).replace(/\.md$/i, "") === name);
    throw new McpError(
      ErrorCode.InvalidParams,
      bad ? `Prompt ${name} can't be read (${bad.file}): ${bad.reason}` : `Unknown prompt: ${name}`,
    );
  }
  return prompt;
}

// ---------- MCP server ----------

const server = new Server(
  { name: "prompt-library", version: "0.3.0" },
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
        "and the folder path where prompt files live (new prompts are added as <name>.md there). " +
        "A prompt whose file isn't <name>.md is followed by [file: <path in that folder>]. " +
        "Prompts marked [private] live in the private prompts folder it also reports.",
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
      const skipped = [];
      const prompts = [...(await loadPrompts(skipped)).values()];
      const header =
        `Prompts folder: ${DIRS.public}\n` +
        (DIRS.private && existsSync(DIRS.private)
          ? `Private prompts folder: ${DIRS.private} (prompts marked [private] live here)\n`
          : "") +
        (syncProblem ? `Git sync problem: ${syncProblem}\n` : "") +
        skipped.map((s) => `Skipped, can't be read: ${s.file}: ${s.reason}\n`).join("");
      if (!prompts.length) return text(`${header}\nNo prompts found.`);
      return text(
        `${header}\n` +
        prompts
          .map((p) => {
            const args = p.arguments.map((a) => (a.required ? a.name : `${a.name}?`)).join(", ");
            return `- ${p.name}${p.private ? " [private]" : ""}${p.path === `${p.name}.md` ? "" : ` [file: ${p.path}]`}${args ? ` (${args})` : ""}${p.description ? `: ${p.description}` : ""}`;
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
// Watches both folders. A private folder created after startup is loaded on the next request, but
// edits in it don't notify clients until the server restarts.
// Edits in the private folder are also committed and pushed a few seconds after they stop.
let timer;
let syncTimer;
let closing = false;
const watchers = [];
const isGitInternal = (file) => String(file ?? "").split(/[\\/]/)[0] === ".git";
function watchPrompts(dir, { syncOnChange = false } = {}) {
  if (closing || !dir || !existsSync(dir)) return;
  try {
    const watcher = watch(dir, { recursive: true }, (_event, file) => {
      if (isGitInternal(file)) return;
      clearTimeout(timer);
      timer = setTimeout(() => server.sendPromptListChanged().catch(() => {}), 250);
      if (syncOnChange) {
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => runSync(), 3000);
      }
    });
    watcher.on("error", (err) => log(`file watch stopped for ${dir}: ${err.message}`));
    watchers.push(watcher);
  } catch (err) {
    log(`file watching unavailable for ${dir}: ${err.message}`);
  }
}

// The client is gone once stdin closes, even if it crashed. With the watchers closed, Node exits by
// itself after any request or sync that is still running.
function stop() {
  closing = true;
  clearTimeout(timer);
  clearTimeout(syncTimer);
  for (const watcher of watchers) watcher.close();
}
process.stdin.once("end", stop).once("close", stop);

await server.connect(new StdioServerTransport());
watchPrompts(DIRS.public);
watchPrompts(DIRS.private, { syncOnChange: true });
const syncState = await sync.enabled();
log(
  `serving prompts from ${DIRS.public}` +
    (DIRS.private && existsSync(DIRS.private) ? ` and private prompts from ${DIRS.private}` : "") +
    (syncState.ok ? " (git sync on)" : ""),
);
if (!closing && (syncState.ok || sync.mode === "on")) runSync({ force: true });
