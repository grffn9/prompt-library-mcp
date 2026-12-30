# prompt-library-mcp

[![CI](https://github.com/grffn9/prompt-library-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/grffn9/prompt-library-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/node-20%2B-blue.svg)

A small [MCP](https://modelcontextprotocol.io) server that serves one library of markdown prompt
templates to every AI tool you use: Claude Code, Claude Desktop, GitHub Copilot in VS Code, and
Antigravity.

Good prompts take work, and they end up scattered: a slash command in one tool, a snippet file in
another, a note you paste from. Here each prompt is one markdown file. Connect each tool to this
server once, and every prompt shows up in all of them as a slash command, such as
`/prompt-library:code-review` in Claude Code or `/mcp.prompt-library.code-review` in Copilot.
Edit a file and every tool gets the new version on its next request.

- Every `.md` file in `prompts/` becomes an MCP **prompt**, with arguments taken from its
  frontmatter and `{{placeholders}}`.
- A second, **private prompts folder** (`prompts-private/`, gitignored) holds prompts you don't
  want in a public repo. Both folders are served together, and if the private folder is a git
  clone, edits to it are committed and pushed for you.
- Files are re-read on every request, so new or edited prompts show up without a restart, and the
  server tells clients when a folder changes.
- Two **tools**, `list_prompts` and `get_prompt`, expose the same prompts for clients that support
  MCP tools but don't show MCP prompts. In those, just ask: *"use my code-review prompt"*.

## Install

Requires Node.js 20 or later.

```bash
git clone https://github.com/grffn9/prompt-library-mcp.git
cd prompt-library-mcp
npm install
npm test
```

In the configs below, replace `/path/to/prompt-library-mcp` with the absolute path to your clone.
On Windows, use forward slashes (`C:/dev/prompt-library-mcp/server.js`) or escape the
backslashes in JSON.

## Connect your tools

### Claude Code

```bash
claude mcp add prompt-library --scope user -- node /path/to/prompt-library-mcp/server.js
```

Type `/` and look for entries like `/prompt-library:code-review (MCP)`, or type the full form,
`/mcp__prompt-library__code-review`. Run `/mcp` to check that the server is connected. In the
Claude desktop app, a brand-new session doesn't list MCP prompts until its first message has been
sent, because that's when MCP servers connect. To use a prompt as your opening message, ask for it
by name, for example "use my create-prompt prompt", and the model fetches it through `get_prompt`.

Claude Code splits arguments on spaces, one word per argument:
`/mcp__prompt-library__create-prompt repo` works, but a multi-word idea after it gets cut up.
Leave free text off and give it in the chat instead.

### GitHub Copilot (VS Code)

Run **MCP: Open User Configuration** from the Command Palette and add:

```json
{
  "servers": {
    "prompt-library": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/prompt-library-mcp/server.js"]
    }
  }
}
```

Prompts appear in Copilot Chat as `/mcp.prompt-library.code-review`.

### Antigravity

In the Agent panel, open **⋯ → MCP Servers → Manage MCP Servers → View raw config**
(`~/.gemini/antigravity/mcp_config.json`) and add:

```json
{
  "mcpServers": {
    "prompt-library": {
      "command": "node",
      "args": ["/path/to/prompt-library-mcp/server.js"]
    }
  }
}
```

If prompts don't show up in a menu, ask the agent to use a prompt by name. It calls the
`get_prompt` tool.

### Claude Desktop

Edit `claude_desktop_config.json` (`%APPDATA%\Claude\` on Windows,
`~/Library/Application Support/Claude/` on macOS) and add the same `mcpServers` entry as for
Antigravity. Restart Claude Desktop. The prompts are listed under the **+** menu.

> Claude.ai on the web can't reach a local server. To use your prompts there, you'd have to host
> this server remotely over HTTP.

### Other clients

Any MCP client that can start a stdio server works: run `node /path/to/prompt-library-mcp/server.js`.

## Writing prompts

```markdown
---
description: Explain a piece of code or a concept at a chosen level
arguments:
  - name: topic
    description: The code, file, or concept to explain
    required: true
  - name: level
    description: Audience level
---
Explain {{topic}} to someone at the {{level}} level.
```

- **Name:** taken from the file name (`explain.md` becomes `explain`), unless the frontmatter sets
  `name:`. `title:` and `description:` are optional too.
- **Frontmatter:** optional. A file with no frontmatter is still a valid prompt.
- **Arguments:** each `{{placeholder}}` in the body is an argument. One that isn't declared in the
  frontmatter is optional, and becomes an empty string if it isn't supplied. A missing required
  argument is an error.
- **Subfolders:** allowed. Names must be unique across a folder and its subfolders.
- **Skipped files:** names starting with `_` (such as `_draft.md`) or `.`, `README.md`, and anything inside
  a dot-folder such as `.git`.
- **Argument order:** Claude Code splits arguments on spaces, so prefer one-word arguments. Put any
  free-text argument last, make it optional, and have the prompt ask for it if it's missing.

The `create-prompt` and `edit-prompt` prompts write and revise prompts for this library for you.

## Private prompts

Some prompts are personal: they name your employer's systems, your coursework, or your own files.
Keep those out of the public repo in a folder of their own, and the server serves both folders
together:

| Folder | Default | Override |
| --- | --- | --- |
| Public prompts | `prompts/` in this repo | `PROMPTS_DIR` |
| Private prompts (optional) | `prompts-private/` in this repo, gitignored | `PRIVATE_PROMPTS_DIR` |

The simplest setup is a private git repo of your own cloned into that folder, so it's versioned
and synced between machines without any config change:

```bash
git clone https://github.com/<you>/prompts-private.git prompts-private
```

### Git sync

When the private folder is the top of its own git clone with an upstream branch, the server keeps
it in sync on its own:

- **Edits are pushed.** A few seconds after files in the folder stop changing (a prompt you edited
  by hand, or one `create-prompt` or `edit-prompt` wrote), the server commits everything with the
  message "Update private prompts" and pushes.
- **Other machines' edits are pulled.** On startup, and then at most once a minute as prompts are
  requested, the server fetches and rebases onto them, as `git pull --rebase` does. Sync runs in the background, so a request never
  waits on the network; a pulled prompt shows up on the next request.
- **It stays out of your way.** While a merge, rebase or conflict of your own is unfinished in the
  folder, sync pauses. It carries on once you've finished.
- **Failures never break the server.** A failed pull is undone, so the folder is never left
  mid-rebase, and it's retried within about a minute, as is a failed push. If two machines changed
  the same line, sync can't continue until you run `git pull` in the folder and fix the conflict.
  A git command that takes longer than 30 seconds, such as a fetch from a remote that never answers,
  is stopped along with everything it started. Problems are logged to stderr and shown by
  `list_prompts`. Git is run with terminal prompts and sign-in windows turned off, so sign in once
  by hand first.

Only the private folder is synced, never `prompts/` or this repo, and a private folder that is just
a subfolder of another repo is left alone. Set `PROMPT_GIT_SYNC` to control it:

| `PROMPT_GIT_SYNC` | Behavior |
| --- | --- |
| unset (default) | Sync when the private folder is its own clone with an upstream; otherwise do nothing. |
| `true` | The same, but log why if the folder can't be synced. |
| `false` | Never run git. |

- If the private folder doesn't exist, it's skipped. It's checked again on every request, so a
  folder created later is picked up without a restart.
- **A private prompt with the same name as a public one wins.** That lets you keep a personal
  version of a shared prompt. The override is logged to stderr once.
- `list_prompts` reports both folder paths, marks private prompts `[private]`, and gives the file of
  any prompt that isn't in `<name>.md`, so `edit-prompt` knows which file, and which repo, to change.
  It also lists files it had to skip, such as ones with broken frontmatter.
- CI fails if anything under `prompts-private/` is ever committed to this repo.

## Prompts

| Prompt | What it does |
| --- | --- |
| **Building software** | |
| `implement-feature` | Implements a feature with TDD, unattended, through an opened, reviewed and merged PR, then files follow-up issues |
| `implement-feature-org` | The same for an organization's repo: stops at a pushed branch and hands you the PR title and description |
| `build-epic` | Interviews you, then writes an epic agents can build without you: a charter for a new app, or a charter plus goal-sized issues |
| `scaffold-repo` | Optionally checks whether a small tool is worth building, then builds a working starter repo and files follow-up issues |
| `review-codebase` | Finds bugs and poor construction, fixes them with TDD, and opens a PR after your approval |
| `restyle-ui` | Restyles an app's UI to a style you describe, a site you name, or one it suggests |
| `deploy-cloudflare-access` | Puts a web app behind Cloudflare Tunnel and Access, with JWT checks in the app |
| `code-review` | Reviews code for bugs, edge cases and clarity |
| `commit-message` | Writes a commit message for the staged changes |
| `explain` | Explains code or a concept at a chosen level |
| **Prompts and context** | |
| `create-prompt` | Interviews you about a prompt idea, then writes a best-practice prompt for this library |
| `edit-prompt` | Edits a prompt in this library, first checking whether the change is already covered |
| `new-context` | Starts a saved context for an area of your work, for a context-library MCP server |
| `update-context` | At the end of a session, proposes updates to a saved context |
| **Job search** | |
| `position-description` | Interviews you about one position, then writes a complete, neutral description of what you did, in 4,000 characters or less |
| `resume-bullets` | Turns notes about a role into a resume entry with two-line bullets |
| `tailor-resume` | Tailors a resume to a posting from an experience bank and saves a ready-to-submit file |
| `profile-resume` | Writes a one-page resume from profile experiences, styled after an uploaded resume |
| `cover-letter` | Writes a tailored cover letter, or answers an application's essay questions |
| `profile-cover-letter` | Writes a one-page cover letter from profile experiences |
| **Study and documents** | |
| `integrate-notes` | Fits new course material into an existing Obsidian study note |
| `make-cheat-sheet` | Turns course notes and practice exams into a printable two-sided cheat sheet in Canva |
| `edit-cheat-sheet` | Makes changes to an existing cheat sheet and keeps it print-ready |
| `make-slides` | Builds or restyles a .pptx deck that reads like a strong business deck |

## Develop

```bash
npm install
npm test     # node --test: the MCP smoke test, private-folder and git sync tests
npm start    # run the server on stdio (logs go to stderr; stdout carries the protocol)
```

`server.js` wires the MCP handlers; `lib/prompts.js` finds, parses and renders prompt files, and
`lib/git-sync.js` syncs the private folder. The tests start the real server over stdio with the
MCP SDK client, and use temporary folders and git repos for private prompts, so a local
`prompts-private/` never affects them. CI runs them on Linux, macOS
and Windows with Node 20 and the current LTS.

## How it was built

The server and most of the prompts were written with Claude Code. Prompts are themselves drafted
and revised through the library's own `create-prompt` and `edit-prompt` prompts, which commit the
file straight to `main` so every tool sees it right away. Larger changes landed as pull requests.

## License

[MIT](LICENSE)
