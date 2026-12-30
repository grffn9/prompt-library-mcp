// Git sync for the private prompts folder, against real git repos in a temp folder.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import net from "node:net";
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

// Both machines change the same line: b's edit is pushed, and a's is committed but clashes with it.
async function clash(t) {
  const m = await machines(t);
  await writeFile(path.join(m.b, "p.md"), "from b\n");
  assert.deepEqual(await new PrivateSync(m.b).sync(), []);
  await writeFile(path.join(m.a, "p.md"), "from a\n");
  git(m.a, "add", "--all");
  git(m.a, "commit", "--quiet", "-m", "a's edit");
  git(m.a, "fetch", "--quiet");
  return m;
}
const remoteFile = (m, file) => git(m.remote, "show", `main:${file}`);

test("sync waits while a merge is being resolved by hand, then carries on", async (t) => {
  const m = await clash(t);
  const sync = new PrivateSync(m.a);
  assert.throws(() => git(m.a, "merge", "origin/main"));
  for (const options of [{}, { force: true }]) {
    assert.match((await sync.sync(options))[0], /git sync is paused: a merge is in progress/);
  }
  assert.match(git(m.a, "status", "--porcelain"), /^AA p\.md/m);
  assert.equal(remoteFile(m, "p.md"), "from b");

  await writeFile(path.join(m.a, "p.md"), "both\n");
  git(m.a, "add", "--all");
  git(m.a, "commit", "--quiet", "-m", "Merge");
  assert.deepEqual(await sync.sync({ force: true }), []); // the resolved conflict doesn't come back
  assert.equal(remoteFile(m, "p.md"), "both");
});

test("sync never aborts or commits into a rebase it didn't start", async (t) => {
  const m = await clash(t);
  const sync = new PrivateSync(m.a);
  assert.equal((await sync.enabled()).ok, true); // known to be a clone before the rebase starts
  assert.throws(() => git(m.a, "rebase", "origin/main"));
  await writeFile(path.join(m.a, "p.md"), "half done\n");
  const head = git(m.a, "rev-parse", "HEAD");
  assert.match((await sync.sync({ force: true }))[0], /paused: a rebase is in progress/);
  assert.equal(await readFile(path.join(m.a, "p.md"), "utf8"), "half done\n");
  assert.equal(git(m.a, "rev-parse", "HEAD"), head);
});

test("a conflict keeps being reported, and later edits are kept but not pushed", async (t) => {
  const m = await clash(t);
  const sync = new PrivateSync(m.a);
  assert.match((await sync.sync())[0], /git pull failed: .*could not apply/);
  assert.match((await sync.sync())[0], /git pull failed/); // within the interval
  await writeFile(path.join(m.a, "new.md"), "New\n");
  assert.match((await sync.sync())[0], /git pull failed/);
  assert.match(git(m.a, "status", "--branch", "--porcelain"), /^## main\.\.\.origin\/main \[ahead 2, behind 1\]$/);
  assert.equal(remoteFile(m, "p.md"), "from b");
});

test("a GIT_DIR inherited from a git hook doesn't redirect private prompts", async (t) => {
  const { a, b, base } = await machines(t);
  const plain = path.join(base, "plain");
  await mkdir(plain);
  await writeFile(path.join(plain, "secret.md"), "Secret");
  process.env.GIT_DIR = path.join(b, ".git");
  try {
    assert.match((await new PrivateSync(plain, { mode: "on" }).sync({ force: true }))[0], /git sync is on, but/);
    await writeFile(path.join(a, "mine.md"), "Mine");
    assert.deepEqual(await new PrivateSync(a).sync(), []);
  } finally {
    delete process.env.GIT_DIR;
  }
  assert.equal(git(b, "log", "-1", "--format=%s"), "Start");
  assert.equal(git(a, "log", "-1", "--format=%s"), "Update private prompts");
});

test("sync stops if the folder's own .git goes away, leaving the repo around it alone", async (t) => {
  const { remote, a } = await machines(t);
  const inner = path.join(a, "prompts-private");
  git(a, "clone", "--quiet", remote, inner);
  configure(inner);
  const sync = new PrivateSync(inner, { mode: "on" });
  assert.deepEqual(await sync.sync({ force: true }), []);
  await rm(path.join(inner, ".git"), { recursive: true, force: true, maxRetries: 5 });
  await writeFile(path.join(a, "wip.txt"), "WIP");
  assert.match((await sync.sync({ force: true }))[0], /isn't the top of its own git clone/);
  assert.match(git(a, "status", "--porcelain"), /\?\? wip\.txt/);
  assert.equal(git(a, "rev-list", "--count", "HEAD"), "1");
});

test("syncs waiting for a running one share a single run, and two servers take turns", async (t) => {
  const { a } = await machines(t);
  const sync = new PrivateSync(a);
  const first = sync.sync();
  const second = sync.sync();
  await first;
  assert.notEqual(sync.sync(), second); // the second has started, so a new one is needed
  const other = new PrivateSync(a);
  const results = await Promise.all([sync.sync({ force: true }), other.sync({ force: true })]);
  assert.deepEqual(results, [[], []]);
  assert.equal(existsSync(path.join(a, ".git", "prompt-sync.lock")), false);

  const one = new PrivateSync(a, { mode: "off" });
  const runs = [one.sync(), one.sync(), one.sync({ force: true })];
  assert.equal(runs[1], runs[0]);
  await Promise.all(runs);
});

test("list_prompts shows a sync problem, and the server exits when its client goes away", async (t) => {
  const m = await clash(t);
  const pub = path.join(m.base, "public");
  await mkdir(pub);
  const server = spawn(process.execPath, [path.join(import.meta.dirname, "..", "server.js")], {
    env: { ...process.env, PROMPTS_DIR: pub, PRIVATE_PROMPTS_DIR: m.a, PROMPT_GIT_SYNC: "" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  t.after(() => server.kill());
  const exited = new Promise((resolve) => server.once("exit", resolve));
  let out = "";
  let err = "";
  server.stdout.on("data", (d) => (out += d));
  server.stderr.on("data", (d) => (err += d));
  const until = async (ok, what) => {
    const deadline = Date.now() + 60_000;
    while (!ok()) {
      assert.ok(Date.now() < deadline, `${what}\n${err}`);
      await new Promise((r) => setTimeout(r, 100));
    }
  };
  const send = (msg) => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...msg })}\n`);
  const params = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } };
  send({ id: 1, method: "initialize", params });
  await until(() => /git pull failed/.test(err), "the conflict is logged");
  send({ method: "notifications/initialized" });
  send({ id: 2, method: "tools/call", params: { name: "list_prompts", arguments: {} } });
  await until(() => out.includes('"id":2'), "list_prompts answers");
  assert.match(out, /Git sync problem: git pull failed/);

  server.stdin.end(); // no kill, as when the client has crashed
  assert.equal(await Promise.race([exited, new Promise((r) => setTimeout(r, 60_000, "still running"))]), 0);
});

// A server on this machine that accepts connections and never answers. A process that has connected
// is alive for as long as its connection is open, so this also shows what git left running. Start it
// before making the clones, so that it's also cleaned up first: Windows can't delete a folder that a
// process left behind is still using.
async function silentServer(t) {
  const open = new Set();
  const silent = { connections: 0, open };
  const server = net.createServer((socket) => {
    silent.connections++;
    open.add(socket);
    socket.on("error", () => {}).on("close", () => open.delete(socket)).resume();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    for (const socket of open) socket.destroy(); // ends whatever is still waiting for an answer
    server.close();
  });
  silent.port = server.address().port;
  // Whether everything that connected is gone. The wait is only for the news of it to arrive:
  // nothing here ever times out by itself, so a process left running is still there at the end.
  silent.allGone = async () => {
    for (let i = 0; i < 50 && open.size; i++) await new Promise((r) => setTimeout(r, 100));
    return open.size === 0;
  };
  return silent;
}

// A git filter that never finishes and won't stop when asked, so git hangs while it holds index.lock.
async function hangingFilter(m, kind, file, silent) {
  const script = path.join(m.base, "hang.mjs");
  await writeFile(
    script,
    `import net from "node:net";
process.on("SIGTERM", () => {});
const end = () => process.exit(1);
net.connect(${silent.port}, "127.0.0.1").on("error", end).on("close", end).resume();
`,
  );
  const command = [process.execPath, script].map((p) => `"${p.replaceAll("\\", "/")}"`).join(" ");
  git(m.a, "config", `filter.hang.${kind}`, command);
  await writeFile(path.join(m.a, ".git", "info", "attributes"), `${file} filter=hang\n`);
  return () => git(m.a, "config", "--unset", `filter.hang.${kind}`);
}

// Records, each time sync runs `rebase --abort`, whether what the stopped git had started is gone.
function watchAborts(sync, silent) {
  const goneAtAbort = [];
  const run = sync.git.bind(sync);
  sync.git = async (...args) => {
    if (args.includes("--abort")) goneAtAbort.push(await silent.allGone());
    return run(...args);
  };
  return goneAtAbort;
}

// Long enough for the git commands around the one that hangs, even on a busy machine.
const gitTimeoutMs = 10_000;

describe("a git command that takes too long", { concurrency: true }, () => {
  test("a remote that never answers: nothing is left running when the pull is undone", async (t) => {
    const silent = await silentServer(t);
    const { a, remote } = await machines(t);
    git(a, "config", "http.proxy", "");
    git(a, "remote", "set-url", "origin", `http://127.0.0.1:${silent.port}/prompts.git`);
    const sync = new PrivateSync(a, { gitTimeoutMs });
    const goneAtAbort = watchAborts(sync, silent);

    assert.match((await sync.sync())[0], /git pull failed: git fetch took longer than 10 s/);
    assert.ok(silent.connections > 0, "git reached the remote");
    assert.deepEqual(goneAtAbort, [true]);

    git(a, "remote", "set-url", "origin", remote);
    assert.deepEqual(await sync.sync({ force: true }), []);
  });

  // On Windows a signal can't be caught, and there ending the server never ended its git.
  const skip = process.platform === "win32" && "no signals on Windows";
  test("ending the server also ends a git that is still running", { skip }, async (t) => {
    const silent = await silentServer(t);
    const { a, base } = await machines(t);
    git(a, "config", "http.proxy", "");
    git(a, "remote", "set-url", "origin", `http://127.0.0.1:${silent.port}/prompts.git`);
    const script = path.join(base, "sync.mjs");
    const lib = new URL("../lib/git-sync.js", import.meta.url).href;
    await writeFile(
      script,
      `import { PrivateSync } from ${JSON.stringify(lib)};
await new PrivateSync(${JSON.stringify(a)}).sync({ force: true });
`,
    );
    const child = spawn(process.execPath, [script], { stdio: "ignore" });
    t.after(() => child.kill("SIGKILL"));
    const exited = new Promise((resolve) => child.once("exit", (code, signal) => resolve(signal)));
    while (!silent.connections && child.exitCode === null) await new Promise((r) => setTimeout(r, 50));
    assert.ok(silent.connections > 0, "git reached the remote");
    child.kill("SIGTERM");
    assert.equal(await exited, "SIGTERM");
    assert.ok(await silent.allGone());
  });

  test("git add: its filter is stopped too, and no index.lock blocks the next sync", async (t) => {
    const silent = await silentServer(t);
    const m = await machines(t);
    const removeFilter = await hangingFilter(m, "clean", "mine.md", silent);
    await writeFile(path.join(m.a, "mine.md"), "Mine");
    const sync = new PrivateSync(m.a, { gitTimeoutMs });

    assert.match((await sync.sync())[0], /git commit failed/);
    assert.ok(silent.connections > 0, "the filter ran");
    const gone = await silent.allGone();
    const locked = existsSync(path.join(m.a, ".git", "index.lock"));
    assert.deepEqual({ gone, locked }, { gone: true, locked: false });

    removeFilter();
    assert.deepEqual(await sync.sync({ force: true }), []);
    assert.equal(remoteFile(m, "mine.md"), "Mine");
  });

  test("git rebase: it is undone, and the next sync works", async (t) => {
    const silent = await silentServer(t);
    const m = await machines(t);
    await writeFile(path.join(m.b, "from-b.md"), "B");
    assert.deepEqual(await new PrivateSync(m.b).sync(), []);
    const removeFilter = await hangingFilter(m, "smudge", "from-b.md", silent);
    await writeFile(path.join(m.a, "from-a.md"), "A");
    const sync = new PrivateSync(m.a, { gitTimeoutMs });
    const goneAtAbort = watchAborts(sync, silent);

    assert.match((await sync.sync())[0], /git pull failed/);
    assert.ok(silent.connections > 0, "the filter ran");
    const left = ["index.lock", "rebase-merge", "rebase-apply"].filter((f) =>
      existsSync(path.join(m.a, ".git", f)),
    );
    assert.deepEqual({ goneAtAbort, left }, { goneAtAbort: [true], left: [] });

    removeFilter();
    assert.deepEqual(await sync.sync({ force: true }), []);
    assert.equal(remoteFile(m, "from-a.md"), "A");
    assert.equal(await readFile(path.join(m.a, "from-b.md"), "utf8"), "B");
  });
});
