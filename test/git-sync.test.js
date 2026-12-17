// Git sync for the private prompts folder, against real git repos in a temp folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrivateSync, syncMode } from "../lib/git-sync.js";

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();

function configure(dir) {
  git(dir, "config", "user.name", "Test");
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "commit.gpgsign", "false");
  git(dir, "config", "core.autocrlf", "false");
}

// A bare "remote" and two clones of it, as two machines' private prompts folders.
async function machines(t) {
  const base = await mkdtemp(path.join(tmpdir(), "prompt-sync-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const remote = path.join(base, "remote.git");
  git(base, "init", "--quiet", "--bare", "--initial-branch=main", remote);
  const a = path.join(base, "a");
  git(base, "clone", "--quiet", remote, a);
  configure(a);
  await writeFile(path.join(a, "README.md"), "# private prompts\n");
  git(a, "add", "--all");
  git(a, "commit", "--quiet", "-m", "Start");
  git(a, "push", "--quiet", "-u", "origin", "main");
  const b = path.join(base, "b");
  git(base, "clone", "--quiet", remote, b);
  configure(b);
  return { base, remote, a, b };
}

test("PROMPT_GIT_SYNC: on, off, or auto when unset or unrecognized", () => {
  for (const v of ["1", "true", "ON", " yes "]) assert.equal(syncMode(v), "on");
  for (const v of ["0", "false", "Off", "no"]) assert.equal(syncMode(v), "off");
  for (const v of [undefined, "", "maybe"]) assert.equal(syncMode(v), "auto");
});

test("an edit on one machine is committed, pushed and pulled on the other", async (t) => {
  const { a, b } = await machines(t);
  await writeFile(path.join(a, "mine.md"), "---\ndescription: Mine\n---\nHello");

  assert.deepEqual(await new PrivateSync(a).sync(), []);
  assert.equal(git(a, "status", "--porcelain"), "");
  assert.equal(git(a, "rev-list", "--count", "@{u}..HEAD"), "0");

  assert.deepEqual(await new PrivateSync(b).sync({ force: true }), []);
  assert.equal(
    await readFile(path.join(b, "mine.md"), "utf8"),
    "---\ndescription: Mine\n---\nHello",
  );
});

test("edits to different prompts on both machines end up on both", async (t) => {
  const { a, b } = await machines(t);
  await writeFile(path.join(a, "from-a.md"), "A");
  await writeFile(path.join(b, "from-b.md"), "B");
  const syncA = new PrivateSync(a);
  const syncB = new PrivateSync(b);

  assert.deepEqual(await syncA.sync(), []);
  assert.deepEqual(await syncB.sync(), []); // commits, rebases onto A's push, pushes
  assert.deepEqual(await syncA.sync({ force: true }), []);

  for (const dir of [a, b]) {
    assert.ok(existsSync(path.join(dir, "from-a.md")), `${dir} has from-a.md`);
    assert.ok(existsSync(path.join(dir, "from-b.md")), `${dir} has from-b.md`);
  }
});

test("pulls happen at most once per interval unless forced", async (t) => {
  const { a, b } = await machines(t);
  const syncB = new PrivateSync(b, { pullIntervalMs: 60_000 });
  assert.deepEqual(await syncB.sync({ force: true }), []);

  await writeFile(path.join(a, "later.md"), "Later");
  assert.deepEqual(await new PrivateSync(a).sync(), []);

  assert.deepEqual(await syncB.sync(), []);
  assert.equal(existsSync(path.join(b, "later.md")), false, "no pull within the interval");
  assert.deepEqual(await syncB.sync({ force: true }), []);
  assert.equal(existsSync(path.join(b, "later.md")), true);
});

test("a folder that is only a subfolder of another repo is never synced", async (t) => {
  const { a } = await machines(t);
  const inner = path.join(a, "prompts-private");
  await mkdir(inner);
  await writeFile(path.join(inner, "secret.md"), "Secret");

  const sync = new PrivateSync(inner, { mode: "on" });
  const warnings = await sync.sync({ force: true });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /isn't the top of its own git clone/);
  assert.equal((await sync.enabled()).ok, false);
  // Nothing was committed in the outer repo.
  assert.match(git(a, "status", "--porcelain"), /prompts-private/);
  assert.equal(git(a, "rev-list", "--count", "HEAD"), "1");

  // In auto mode the same folder is skipped quietly.
  assert.deepEqual(await new PrivateSync(inner).sync({ force: true }), []);
});

test("off, missing folders and folders without an upstream do nothing", async (t) => {
  const { a, base } = await machines(t);
  await writeFile(path.join(a, "pending.md"), "Pending");
  assert.deepEqual(await new PrivateSync(a, { mode: "off" }).sync({ force: true }), []);
  assert.match(git(a, "status", "--porcelain"), /pending\.md/);

  assert.deepEqual(await new PrivateSync(path.join(base, "nope")).sync(), []);
  assert.deepEqual(await new PrivateSync(undefined).sync(), []);

  const local = path.join(base, "local-only");
  await mkdir(local);
  git(local, "init", "--quiet", "--initial-branch=main");
  configure(local);
  await writeFile(path.join(local, "x.md"), "X");
  const sync = new PrivateSync(local, { mode: "on" });
  const [warning] = await sync.sync();
  assert.match(warning, /no git upstream/);
  assert.match(git(local, "status", "--porcelain"), /x\.md/);
});

test("a failed push is reported and retried on the next sync", async (t) => {
  const { a, remote, base } = await machines(t);
  const moved = path.join(base, "moved.git");
  git(base, "-c", "core.longpaths=true", "clone", "--quiet", "--bare", remote, moved);
  await rm(remote, { recursive: true, force: true }); // the remote goes away

  await writeFile(path.join(a, "offline.md"), "Offline");
  const sync = new PrivateSync(a);
  const warnings = await sync.sync();
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /git (pull|push) failed/);
  assert.equal(git(a, "status", "--porcelain"), "", "the edit is committed locally");

  git(a, "remote", "set-url", "origin", moved); // back online
  assert.deepEqual(await sync.sync({ force: true }), []);
  assert.equal(git(a, "rev-list", "--count", "@{u}..HEAD"), "0");
});

test("the server commits and pushes a private prompt edit by itself", async (t) => {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");
  const { a, b } = await machines(t);
  const pub = path.join(a, "..", "public");
  await mkdir(pub);
  await writeFile(path.join(pub, "hello.md"), "Hello");

  const client = new Client({ name: "test", version: "0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(import.meta.dirname, "..", "server.js")],
      env: {
        ...process.env,
        PROMPTS_DIR: pub,
        PRIVATE_PROMPTS_DIR: a,
        PROMPT_GIT_SYNC: "",
      },
      stderr: "ignore",
    }),
  );
  try {
    const names = async () => (await client.listPrompts()).prompts.map((p) => p.name).sort();
    assert.deepEqual(await names(), ["hello"]);

    await writeFile(path.join(a, "new-private.md"), "---\ndescription: New\n---\nNew one");
    const deadline = Date.now() + 20_000;
    while (git(a, "status", "--porcelain") || git(a, "rev-list", "--count", "@{u}..HEAD") !== "0") {
      assert.ok(Date.now() < deadline, "the edit was committed and pushed within 20 seconds");
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.deepEqual(await names(), ["hello", "new-private"]);
    git(b, "pull", "--quiet");
    assert.ok(existsSync(path.join(b, "new-private.md")));
  } finally {
    await client.close(); // before the temp folder is removed: Windows won't delete a watched folder
  }
});
