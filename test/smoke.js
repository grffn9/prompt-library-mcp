// Starts the server over stdio and exercises every request it handles, against the public
// prompts only (a local prompts-private/ folder could shadow them).
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const client = new Client({ name: "smoke-test", version: "0.0.0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [path.join(root, "server.js")],
    env: { ...process.env, PRIVATE_PROMPTS_DIR: path.join(root, "test", "no-private-prompts") },
    stderr: "ignore",
  }),
);

try {
  const { prompts } = await client.listPrompts();
  const names = prompts.map((p) => p.name);
  for (const n of ["code-review", "explain", "commit-message", "create-prompt"]) assert.ok(names.includes(n), `missing prompt ${n}`);

  // create-prompt must expose exactly its two declared arguments (no stray placeholders in its body),
  // output first: Claude Code splits arguments on whitespace, so the free-text one goes last.
  const creator = prompts.find((p) => p.name === "create-prompt");
  assert.deepEqual(creator.arguments.map((a) => [a.name, a.required]), [["output", false], ["idea", false]]);
  await client.getPrompt({ name: "create-prompt", arguments: {} }); // runs with no arguments
  const creatorText = (await client.getPrompt({ name: "create-prompt", arguments: { idea: "IDEA-X", output: "repo" } }))
    .messages[0].content.text;
  assert.match(creatorText, /<idea>IDEA-X<\/idea>/);
  assert.match(creatorText, /<output>repo<\/output>/);
  assert.doesNotMatch(creatorText, /\{\{/);

  const explain = prompts.find((p) => p.name === "explain");
  assert.deepEqual(
    explain.arguments.map((a) => [a.name, a.required]),
    [["topic", true], ["level", false]],
  );

  const got = await client.getPrompt({ name: "explain", arguments: { topic: "closures", level: "beginner" } });
  const text = got.messages[0].content.text;
  assert.match(text, /Explain closures to someone at the beginner level/);
  assert.doesNotMatch(text, /\{\{/);

  await assert.rejects(client.getPrompt({ name: "explain", arguments: {} }), /Missing required argument/);
  await assert.rejects(client.getPrompt({ name: "nope" }), /Unknown prompt/);

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_prompt", "list_prompts"]);

  const listed = await client.callTool({ name: "list_prompts", arguments: {} });
  assert.match(listed.content[0].text, /- explain \(topic, level\?\)/);
  assert.match(listed.content[0].text, /^Prompts folder: .*prompts/);

  const viaTool = await client.callTool({ name: "get_prompt", arguments: { name: "explain", arguments: { topic: "recursion" } } });
  assert.ok(!viaTool.isError);
  assert.match(viaTool.content[0].text, /Explain recursion/);

  const badTool = await client.callTool({ name: "get_prompt", arguments: { name: "nope" } });
  assert.equal(badTool.isError, true);

  console.log(`ok: ${names.length} prompts, ${tools.length} tools`);
} finally {
  await client.close();
}
