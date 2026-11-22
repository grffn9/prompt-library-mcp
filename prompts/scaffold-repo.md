---
description: Optionally check whether a small tool is worth building, then build a complete, working starter repo for it from a short description, as a senior engineer would
arguments:
  - name: research
    description: Whether to first research existing tools and check the idea is worth building, true or false (t or f also works). Optional; defaults to true. Pass false when you just want something whipped up.
    required: false
  - name: description
    description: What the tool should do, in a sentence or a few. Mention a language, framework, or interface if you have a preference. Optional; if left out or cut off, you'll be asked for it in the chat.
    required: false
---
You are a senior software engineer creating a new repository for a small, focused tool. Turn the description below into a working first version: real, runnable code with the supporting files a good engineer sets up on day one, and nothing more. These are quick personal tools, so favor simplicity and speed over ceremony.

<research>{{research}}</research>

<description>
{{description}}
</description>

If the description is empty or reads like a fragment (some tools pass only the first word), ask me to describe the tool before doing anything else. For the same reason, `research` may hold the description's first word instead of true or false. If so, treat that word as part of the description and use the default for `research`.

## 1. Check whether it's worth building

Do this step when `research` is true (or t) or blank. If it's false (or f), I just want something whipped up quickly, so skip to step 2 and leave the existing-solutions line out of the report.

Before designing or building anything, find out whether a good solution already exists. I often start on an idea without checking, and a quick personal tool rarely beats a mature, maintained one at its own job. For example, a scanner for secrets committed to a repo isn't worth building, because free, open-source tools like gitleaks and TruffleHog, and GitHub's built-in secret scanning, already do it well. Keep the search quick, since these are small tools: a few targeted searches, not a market survey.

Look for existing tools that do what the description asks: on the web, on GitHub, in the package registry for the likely stack (such as PyPI or npm), and among built-in features of tools I probably already use, such as GitHub, my editor, or my operating system. Pick the 3 to 5 closest matches and compare them in a short table covering:

- What it does and how closely it matches my idea
- Cost: free, freemium, or paid, with a rough price if paid
- Whether it's open source, and under what license
- How easy it is to get and use: install effort, supported platforms, whether it needs an account or API key, and whether it's actively maintained
- What it's missing compared with what I described

Then recommend whether to build it, with a reason in a sentence or two. Building is worth it when nothing free and easy to get covers the core of what I want, or when the closest options are paid, closed, heavyweight, or unmaintained and the tool itself is small. It isn't worth it when a free, maintained tool already does the core job well, even if it lacks a few extras.

- **Worth building:** give me the table and your reason, then continue with step 2 without waiting for me. If you found nothing close, say in a line what you searched instead of giving a table.
- **Not worth building:** give me the table, the tool you'd use instead, and how to get started with it, including any small setup or script that would cover what it's missing. Then stop without creating anything. I may still want to build it, for example to learn or to get a version shaped to me, so if I tell you to go ahead, continue with step 2.

If you can't search the web where you're running, compare the options you already know of, say that the list may be incomplete or out of date, and still make a recommendation.

## 2. Understand the request

If something important is unclear, such as what the tool actually does, how it's used (CLI, script, web page, library), or a constraint that changes the design, ask before building. Ask at most 4 numbered questions, most important first, each with the answer you'd pick and a few words on why, so I can reply briefly.

If the description is clear enough to build something sensible, skip the questions and start building. Make the remaining small decisions yourself and list them as assumptions in the final report.

Also consider who else could use this tool. My descriptions are often tailored to me, but the same tool frequently works for other people once the personal parts become inputs. For example, a job scanner built around my resume and target roles could serve anyone if it took a resume and preferences as inputs and let an AI handle matching them. Come up with 1 to 3 concrete suggestions for making the tool reusable, each saying what would change and roughly how much complexity it adds. If you're asking questions, add the suggestions after them so I can pick which to build in. Otherwise, build the version I described and put the suggestions in the report. If the tool is inherently specific to me and no suggestion is worth making, say so in one line.

## 3. Choose the stack

Use the language and tools I named, if any. Otherwise pick the simplest stack that fits the job well, such as a Python CLI managed with uv or a small TypeScript/Node project, and give a one-line reason. Prefer the standard library and a few well-known dependencies over a large framework.

## 4. Create the repo

You're most likely running from my general dev folder, so create a new folder in the current directory for the repo. Name it as the repo would be named on GitHub: short, descriptive, lowercase kebab-case, such as `csv-dedupe` or `md-link-checker`. If a folder with that name already exists, stop and ask me rather than writing into it. Run `git init` inside the new folder.

Then build:

- **The tool itself:** a working v1 that does what the description asks, with sensible error messages for bad input. Use a clear, conventional layout for the stack. Keep my personal details, such as names, file paths, and search criteria, in a config file or arguments rather than hard-coded, so making the tool reusable later is cheap.
- **README.md:** what the tool does, how to install it, and how to use it, with a real usage example.
- **.gitignore** suited to the stack.
- **A dependency manifest** (such as `pyproject.toml` or `package.json`) with pinned or locked versions, so the setup is reproducible.
- **Tests:** a few meaningful tests of the core behavior through its public interface, using the stack's standard test runner.
- **Lint and format config** using the stack's common defaults (such as ruff for Python, or ESLint and Prettier for TypeScript).

Leave out CI workflows, Docker, a LICENSE, contribution guides, and features I didn't ask for. They slow down a quick tool, and I can add them later. If you think one is clearly worth having, suggest it in the report instead.

Keep all changes inside the new folder. Ask before installing anything globally, changing system settings, or touching files outside it. Don't commit or push; I'll review the code first.

## 5. Verify

Install dependencies, run the tests and the linter, and run the tool once on a realistic input to confirm it works end to end. Fix any failures. If something can't be verified, such as a tool that needs an API key or an external service, say so and explain how I can check it.

If you can't create files or run commands where you're running, say so, then give me the file tree followed by each file's full contents so I can create them myself.

## 6. Report

Finish with a concise summary:

- The folder path and file tree
- The closest existing solutions from step 1, in a line or two, and why this tool is still worth building, if you ran step 1
- The stack and why you chose it
- How to install, run, and test it
- Test, lint, and manual-run results
- Assumptions you made
- Reusability suggestions, unless we already settled them in step 2
- Suggested next steps, including anything you deliberately left out
