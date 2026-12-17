// The private prompts folder: default location, env overrides, and private-wins-on-name-clash.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { loadPrompts, resolvePromptDirs } from "../lib/prompts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("folders default to prompts/ and prompts-private/ in the repo", () => {
  const dirs = resolvePromptDirs({}, root);
  assert.equal(dirs.public, path.join(root, "prompts"));
  assert.equal(dirs.private, path.join(root, "prompts-private"));
});

test("PROMPTS_DIR and PRIVATE_PROMPTS_DIR override the defaults", () => {
  const pub = path.resolve("some", "public");
  const priv = path.resolve("some", "private");
  assert.deepEqual(resolvePromptDirs({ PROMPTS_DIR: pub, PRIVATE_PROMPTS_DIR: priv }, root), {
    public: pub,
    private: priv,
  });
  // An empty value means "unset", as an empty env var does in most shells' configs.
  assert.equal(resolvePromptDirs({ PRIVATE_PROMPTS_DIR: "" }, root).private, path.join(root, "prompts-private"));
});

test("the private folder is ignored when it is the public folder", () => {
  const same = path.resolve("same");
  assert.equal(resolvePromptDirs({ PROMPTS_DIR: same, PRIVATE_PROMPTS_DIR: same }, root).private, undefined);
});

async function fixture(t) {
  const base = await mkdtemp(path.join(tmpdir(), "prompt-library-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const pub = path.join(base, "public");
  const priv = path.join(base, "private");
  await mkdir(path.join(pub, "nested"), { recursive: true });
  await mkdir(path.join(priv, ".git"), { recursive: true });
  await writeFile(path.join(pub, "shared.md"), "---\ndescription: Public version\n---\nPUBLIC {{x}}");
  await writeFile(path.join(pub, "nested", "only-public.md"), "Only public");
  await writeFile(path.join(pub, "_draft.md"), "Draft");
  await writeFile(path.join(priv, "shared.md"), "---\ndescription: Private version\n---\nPRIVATE {{x}}");
  await writeFile(path.join(priv, "only-private.md"), "---\ndescription: Mine\n---\nSecret stuff");
  await writeFile(path.join(priv, "README.md"), "# My private prompts");
  await writeFile(path.join(priv, ".git", "notes.md"), "not a prompt");
  return { base, pub, priv };
}

test("loads both folders; a private prompt replaces a public one with the same name", async (t) => {
  const { pub, priv } = await fixture(t);
  const logs = [];
  const prompts = await loadPrompts({ public: pub, private: priv }, (m) => logs.push(m));

  assert.deepEqual([...prompts.keys()].sort(), ["only-private", "only-public", "shared"]);
  assert.equal(prompts.get("shared").body, "PRIVATE {{x}}");
  assert.equal(prompts.get("shared").private, true);
  assert.equal(prompts.get("only-public").private, false);
  assert.ok(logs.some((m) => /private prompt "shared" .* overrides /.test(m)), logs.join("\n"));
});

test("a missing private folder is skipped quietly", async (t) => {
  const { base, pub } = await fixture(t);
  const logs = [];
  const prompts = await loadPrompts({ public: pub, private: path.join(base, "nope") }, (m) => logs.push(m));
  assert.deepEqual([...prompts.keys()].sort(), ["only-public", "shared"]);
  assert.deepEqual(logs, []);
});

test("the server serves private prompts over MCP and marks them in list_prompts", async (t) => {
  const { pub, priv } = await fixture(t);
  const client = new Client({ name: "private-test", version: "0.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(root, "server.js")],
      env: { ...process.env, PROMPTS_DIR: pub, PRIVATE_PROMPTS_DIR: priv },
      stderr: "ignore",
    }),
  );
  try {
    await checkServer(client, priv);
  } finally {
    await client.close(); // before the temp folder is removed: Windows won't delete a folder in use
  }
});

async function checkServer(client, priv) {
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name).sort(), ["only-private", "only-public", "shared"]);

  const got = await client.getPrompt({ name: "shared", arguments: { x: "1" } });
  assert.equal(got.messages[0].content.text, "PRIVATE 1");

  const listed = (await client.callTool({ name: "list_prompts", arguments: {} })).content[0].text;
  assert.match(listed, /^Prompts folder: /);
  assert.ok(listed.includes(`Private prompts folder: ${priv}`), listed);
  assert.match(listed, /- only-private \[private\]: Mine/);
  assert.match(listed, /- only-public$/m);
}
