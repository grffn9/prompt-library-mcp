// Optional git sync for the private prompts folder, so private prompts follow you across machines.
// Only the private folder is ever synced, and only when it is the top of its own git clone: a
// private folder that is just a subfolder of some other repo (such as this public one) is left
// alone. Sync also waits while you have a merge or rebase of your own in progress there. Failures
// never fail a request; they come back as a warning to log.

import { execFile } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
// The first line that says what went wrong, after git's "To <url>" and hints.
const firstLine = (err) => {
  const lines = String(err.stderr || err.message)
    .trim()
    .split(/\r?\n/);
  return (lines.find((l) => !/^(To |From |hint:|warning:)/.test(l)) ?? lines[0]).trim();
};

// Variables that point git at a repo other than the folder it runs in. Git sets them for hooks, and
// with one of them set, private prompts would be committed to that other repo.
const REPO_VARS =
  /^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|PREFIX|NAMESPACE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES)$/i;
const gitEnv = () => ({
  // Never open a sign-in window from the background, unless the user's own settings say otherwise.
  GCM_INTERACTIVE: "never",
  SSH_ASKPASS_REQUIRE: "never",
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !REPO_VARS.test(k))),
  GIT_TERMINAL_PROMPT: "0", // never hang waiting for a password
});

// What git leaves in its folder while something is unfinished.
const UNFINISHED = {
  MERGE_HEAD: "a merge",
  "rebase-merge": "a rebase",
  "rebase-apply": "a rebase",
  CHERRY_PICK_HEAD: "a cherry-pick",
  REVERT_HEAD: "a revert",
};
const LOCK_STALE_MS = 5 * 60_000; // longer than a whole sync, whose git commands stop after 30 s each

/** PROMPT_GIT_SYNC: "true"/"1"/"on"/"yes" forces it on, "false"/"0"/"off"/"no" off, else "auto". */
export function syncMode(value) {
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["1", "true", "on", "yes"].includes(v)) return "on";
  if (["0", "false", "off", "no"].includes(v)) return "off";
  return "auto";
}

const samePath = (a, b) => {
  const real = (p) => {
    try {
      return realpathSync.native(p);
    } catch {
      return path.resolve(p);
    }
  };
  const norm = (p) => (process.platform === "win32" ? real(p).toLowerCase() : real(p));
  return norm(a) === norm(b);
};

export class PrivateSync {
  /**
   * @param {string | undefined} dir the private prompts folder
   * @param {{ mode?: "on" | "off" | "auto", pullIntervalMs?: number, gitTimeoutMs?: number, message?: string }} options
   */
  constructor(
    dir,
    {
      mode = "auto",
      pullIntervalMs = 60_000,
      gitTimeoutMs = 30_000,
      message = "Update private prompts",
    } = {},
  ) {
    this.dir = dir;
    this.mode = mode;
    this.pullIntervalMs = pullIntervalMs;
    this.gitTimeoutMs = gitTimeoutMs; // how long one git command may take
    this.message = message;
    this.lastPull = 0;
    this.lastPush = 0; // the last push that failed
    this.pullWarning = null; // why the last pull failed, until one works
    this.pushWarning = null;
    this.running = null; // one sync at a time
    this.queued = null; // the sync waiting for it
    this.ready = null; // cached "is this folder a clone we may sync" check
    this.lastCheck = 0;
  }

  git(...args) {
    return run("git", args, {
      cwd: this.dir,
      timeout: this.gitTimeoutMs,
      windowsHide: true,
      env: gitEnv(),
    });
  }

  /** The clone's git folder, or why this folder isn't one: git looks in the folders above it too. */
  async locate() {
    const { stdout } = await this.git("rev-parse", "--show-toplevel", "--absolute-git-dir");
    const [top, gitDir] = stdout.trim().split(/\r?\n/);
    return samePath(top, this.dir) ? { gitDir } : { why: `${this.dir} isn't the top of its own git clone` };
  }

  /** Whether sync applies: the folder exists, is the root of its own clone, and has an upstream. */
  async check() {
    if (this.mode === "off" || !this.dir || !existsSync(this.dir)) return { ok: false };
    try {
      const { why } = await this.locate();
      if (why) return { ok: false, why };
      await this.git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}");
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        why: `${this.dir} has no git upstream to sync with (${firstLine(err)})`,
      };
    }
  }

  async enabled() {
    // While it isn't ready, check again at most once per interval: the folder may be cloned after
    // the server starts, but a git process on every request is wasteful.
    if (!this.ready || (!this.ready.ok && Date.now() - this.lastCheck >= this.pullIntervalMs)) {
      this.lastCheck = Date.now();
      this.ready = await this.check();
    }
    return this.ready;
  }

  /**
   * Commits local changes, pulls (at most once per interval unless forced, or when there was
   * something to commit) and pushes. Returns warnings to log; an empty list means all is well.
   * One runs at a time, and calls made while one is waiting to start share it.
   * @param {{ force?: boolean }} options
   */
  sync({ force = false } = {}) {
    if (this.queued) {
      this.queued.force ||= force;
      return this.queued.promise;
    }
    const next = { force };
    this.queued = next;
    // A sync that throws never blocks the ones after it.
    const previous = (this.running ?? Promise.resolve()).catch(() => {});
    next.promise = previous.then(() => {
      this.queued = null;
      return this.#sync(next);
    });
    this.running = next.promise;
    return next.promise;
  }

  async #sync({ force }) {
    const state = await this.enabled();
    if (!state.ok) return this.#off(state.why);

    // Look again every time: if the folder's own .git is gone, git would use the repo around it.
    let where;
    try {
      where = await this.locate();
    } catch (err) {
      where = { why: `${this.dir} is no longer a git clone (${firstLine(err)})` };
    }
    if (where.why) {
      this.ready = { ok: false, why: where.why };
      return this.#off(where.why);
    }

    // Another tool's server may be syncing the same folder. It commits everything, so leave it to it.
    const lock = path.join(where.gitDir, "prompt-sync.lock");
    if (!(await this.#lock(lock))) return [this.pullWarning ?? this.pushWarning].filter(Boolean);
    try {
      return await this.#syncLocked(where.gitDir, force);
    } finally {
      await rm(lock, { force: true, maxRetries: 5 });
    }
  }

  #off(why) {
    return this.mode === "on" && why ? [`git sync is on, but ${why}`] : [];
  }

  async #lock(lock) {
    for (const retry of [true, false]) {
      try {
        await writeFile(lock, String(process.pid), { flag: "wx" });
        return true;
      } catch (err) {
        if (!["EEXIST", "EPERM", "EBUSY"].includes(err.code)) throw err;
        const held = await stat(lock).catch(() => null);
        if (!retry || !held || Date.now() - held.mtimeMs < LOCK_STALE_MS) return false;
        await rm(lock, { force: true }); // left by a crash
      }
    }
    return false;
  }

  // Why sync must keep its hands off: committing now would publish conflict markers, and a failed
  // pull would undo the user's rebase.
  #unfinished(gitDir, status) {
    const file = Object.keys(UNFINISHED).find((f) => existsSync(path.join(gitDir, f)));
    if (file) return `${UNFINISHED[file]} is in progress`;
    if (/^(DD|AU|UD|UA|DU|AA|UU) /m.test(status)) return "some files have merge conflicts";
    if (/^## HEAD \(no branch\)/.test(status)) return "no branch is checked out";
    return null;
  }

  async #syncLocked(gitDir, force) {
    let committed = false;
    try {
      const { stdout } = await this.git("status", "--porcelain", "--branch");
      const unfinished = this.#unfinished(gitDir, stdout);
      if (unfinished) {
        return [`git sync is paused: ${unfinished} in ${this.dir}. It resumes once that is finished.`];
      }
      if (stdout.trim().split(/\r?\n/).length > 1) { // the first line is the branch
        await this.git("add", "--all");
        await this.git("commit", "--quiet", "-m", this.message);
        committed = true;
      }
    } catch (err) {
      return [`git commit failed: ${firstLine(err)} (your changes are still saved locally)`];
    }

    const now = Date.now();
    if (force || committed || now - this.lastPull >= this.pullIntervalMs) {
      this.lastPull = now;
      try {
        // Rebase only when there is something new: it would replay a merge the user has already
        // resolved, and hit the same conflict again.
        await this.git("fetch", "--quiet");
        const { stdout: behind } = await this.git("rev-list", "--count", "HEAD..@{u}");
        if (Number(behind.trim()) > 0) await this.git("rebase", "--quiet", "@{u}");
        this.pullWarning = null;
      } catch (err) {
        // Leave the folder usable rather than mid-rebase. Nothing was in progress before this pull.
        await this.git("rebase", "--abort").catch(() => {});
        this.pullWarning = `git pull failed: ${firstLine(err)} (edits are committed here but not shared until a pull works)`;
      }
    }
    // Nothing is pushed until a pull works, and a failed push waits for the next interval.
    if (this.pullWarning) return [this.pullWarning];
    if (this.pushWarning && !force && !committed && now - this.lastPush < this.pullIntervalMs) {
      return [this.pushWarning];
    }

    this.pushWarning = null;
    try {
      const { stdout } = await this.git("rev-list", "--count", "@{u}..HEAD");
      if (Number(stdout.trim()) > 0) await this.git("push", "--quiet");
    } catch (err) {
      this.lastPush = now;
      this.pushWarning = `git push failed: ${firstLine(err)} (committed locally; it will be pushed on a later sync)`;
    }
    return this.pushWarning ? [this.pushWarning] : [];
  }
}
