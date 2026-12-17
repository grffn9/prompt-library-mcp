// Optional git sync for the private prompts folder, so private prompts follow you across machines.
// Only the private folder is ever synced, and only when it is the top of its own git clone: a
// private folder that is just a subfolder of some other repo (such as this public one) is left
// alone. Failures never fail a request; they come back as a warning to log.

import { execFile } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const firstLine = (err) =>
  String(err.stderr || err.message)
    .trim()
    .split(/\r?\n/)[0];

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
   * @param {{ mode?: "on" | "off" | "auto", pullIntervalMs?: number, message?: string }} options
   */
  constructor(
    dir,
    { mode = "auto", pullIntervalMs = 60_000, message = "Update private prompts" } = {},
  ) {
    this.dir = dir;
    this.mode = mode;
    this.pullIntervalMs = pullIntervalMs;
    this.message = message;
    this.lastPull = 0;
    this.running = null; // one sync at a time
    this.ready = null; // cached "is this folder a clone we may sync" check
    this.lastCheck = 0;
  }

  git(...args) {
    return run("git", args, {
      cwd: this.dir,
      timeout: 30_000,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, // never hang waiting for a password
    });
  }

  /** Whether sync applies: the folder exists, is the root of its own clone, and has an upstream. */
  async check() {
    if (this.mode === "off" || !this.dir || !existsSync(this.dir)) return { ok: false };
    try {
      const { stdout: top } = await this.git("rev-parse", "--show-toplevel");
      if (!samePath(top.trim(), this.dir)) {
        return {
          ok: false,
          why: `${this.dir} isn't the top of its own git clone`,
        };
      }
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
   * @param {{ force?: boolean }} options
   */
  sync(options = {}) {
    // One at a time; a sync that throws never blocks the ones after it.
    const previous = (this.running ?? Promise.resolve()).catch(() => {});
    this.running = previous.then(() => this.#sync(options));
    return this.running;
  }

  async #sync({ force = false } = {}) {
    const state = await this.enabled();
    if (!state.ok)
      return this.mode === "on" && state.why ? [`git sync is on, but ${state.why}`] : [];
    const warnings = [];

    let committed = false;
    try {
      const { stdout } = await this.git("status", "--porcelain");
      if (stdout.trim()) {
        await this.git("add", "--all");
        await this.git("commit", "--quiet", "-m", this.message);
        committed = true;
      }
    } catch (err) {
      return [`git commit failed: ${firstLine(err)} (your changes are still saved locally)`];
    }

    const due = force || committed || Date.now() - this.lastPull >= this.pullIntervalMs;
    if (due) {
      this.lastPull = Date.now();
      try {
        await this.git("pull", "--rebase", "--quiet");
      } catch (err) {
        // Leave the folder usable rather than mid-rebase.
        await this.git("rebase", "--abort").catch(() => {});
        return [`git pull failed: ${firstLine(err)}`];
      }
    }

    try {
      const { stdout } = await this.git("rev-list", "--count", "@{u}..HEAD");
      if (Number(stdout.trim()) > 0) await this.git("push", "--quiet");
    } catch (err) {
      warnings.push(
        `git push failed: ${firstLine(err)} (committed locally; it will be pushed on the next sync)`,
      );
    }
    return warnings;
  }
}
