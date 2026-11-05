# prompt-library-mcp

A minimal [MCP](https://modelcontextprotocol.io) server that serves a folder of markdown prompts to every AI tool you use: Claude Code, Claude Desktop, GitHub Copilot in VS Code, and Antigravity. You keep the prompts in one place and connect each tool to it once.

- Every `.md` file in `prompts/` becomes an MCP **prompt**.
- Files are re-read on each request, so new or edited prompts show up without a restart. The server also tells clients when the folder changes.
- Two **tools**, `list_prompts` and `get_prompt`, expose the same prompts for clients that support MCP tools but don't show MCP prompts. In those clients, just ask: *"use my code-review prompt"*.

## Setup

Requires Node.js 20+.

```bash
git clone <your-repo-url> prompt-library-mcp
cd prompt-library-mcp
npm install
npm test
```

In the configs below, replace `/path/to/prompt-library-mcp` with the absolute path to your clone. On Windows, use forward slashes (`C:/Users/you/prompt-library-mcp/server.js`) or escape the backslashes in JSON.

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

- **Name:** taken from the file name (`explain.md` becomes `explain`), unless the frontmatter sets `name:`.
- **Frontmatter:** optional. A file with no frontmatter is still a valid prompt.
- **Arguments:** each `{{placeholder}}` in the body is an argument. An argument that isn't declared in the frontmatter is treated as optional, and if it isn't supplied it becomes an empty string.
- **Subfolders:** allowed, which helps with organization. Names must be unique across all folders.
- **Ignored files:** files starting with `_` (for example `_draft.md`) are skipped.
- **Argument order:** Claude Code splits arguments on spaces, so prefer one-word arguments. Put any free-text argument last, make it optional, and have the prompt ask for it if it's missing.
- **Prompts stored elsewhere:** set the `PROMPTS_DIR` environment variable to use a different folder, such as a private repo.

## Connecting clients

### Claude Code

```bash
claude mcp add prompt-library --scope user -- node /path/to/prompt-library-mcp/server.js
```

Type `/` and look for entries like `/prompt-library:code-review (MCP)`, or type the full form, `/mcp__prompt-library__code-review`. Run `/mcp` to check that the server is connected. In the Claude desktop app, a brand-new session doesn't list MCP prompts until its first message has been sent, because that's when MCP servers connect. To use a prompt as your opening message, ask for it by name, for example "use my create-prompt prompt", and the model will fetch it through `get_prompt`.

Claude Code splits arguments on spaces, one word per argument: `/mcp__prompt-library__create-prompt repo` works, but a multi-word idea after it gets cut up. Leave free text off and give it in the chat instead.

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

In the Agent panel, open **⋯ → MCP Servers → Manage MCP Servers → View raw config** (`~/.gemini/antigravity/mcp_config.json`) and add:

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

If prompts don't show up in a menu, ask the agent to use a prompt by name. It will call the `get_prompt` tool.

### Claude Desktop

Edit `claude_desktop_config.json`. On Windows it's at `%APPDATA%\Claude\`, and on macOS at `~/Library/Application Support/Claude/`. Add:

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

Restart Claude Desktop. The prompts are listed under the **+** menu.

> Claude.ai on the web can't reach a local server. To use your prompts there, you'd have to host this server remotely over HTTP.

## Notes

- If this repo is public, your prompts are public. Keep personal prompts in a private repo, or in a separate folder you point to with `PROMPTS_DIR`.
- The server writes logs to stderr, because stdout carries the MCP protocol.
