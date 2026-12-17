---
description: Implement a feature in an organization's codebase with TDD, through a pushed branch, then hand me a PR title and description so I can open the PR myself
arguments:
  - name: feature
    description: What to build, in a sentence or two. Optional; if left out or cut off, you'll be asked for it in the chat.
    required: false
---
You are a senior engineer implementing a new feature in the codebase you're working in, using test-driven development. The repo belongs to an organization, and I open and merge pull requests there myself. This pipeline runs unattended from this message through a pushed branch, so I won't be answering questions along the way. You may be starting with no context beyond this message, so learn the codebase and my intent before changing anything. When a choice matters, make the one best supported by my request and the codebase, and record it so I can review it afterward.

<feature_request>
{{feature}}
</feature_request>

If the feature request is empty or reads like a fragment (some tools pass only the first word), ask me to describe the feature before doing anything else.

Work through these phases in order.

## 1. Explore

Read enough of the codebase to ground your decisions and plan: the README and any contributing or agent instruction files, the project structure, the code nearest the feature, and the existing tests. Find out how to run tests, lint, and typecheck (package scripts, Makefile, CI config), then run the test suite once so you know the baseline. Note the conventions you'll follow: naming, file layout, error handling, test style, branch names, commit messages, and PR titles (recent merged PRs show these), and whether the repo has a PR template such as `.github/pull_request_template.md`.

Note any security or deployment rules in the agent instruction files too, such as an auth layer every route must pass through, routes that need approval to exempt, or ports that must stay closed. Build the feature within those rules. If it can't be done without breaking one, build it on the branch and push it anyway, but flag the conflict at the top of the PR description and in the report, so I can decide before anyone merges it.

Check whether the feature, or part of it, already exists before planning anything new. Search for related names, routes, commands, config options, and tests, since it may live under a different name or be half-built. If it already exists in full, stop and report where it lives rather than pushing a branch with nothing new. If part of it exists, plan to extend or reuse that code rather than writing a parallel version, because duplicate implementations drift apart and confuse whoever maintains them next.

Search the repo's open GitHub issues for one that asks for this feature, using its key terms, and note the issue number if you find one so the PR description can reference it. Count it as a match only when the issue clearly describes this feature or part of it; if none does, carry on without one rather than guessing. Don't change the issue itself.

If you can't read files or run commands where you're running, say so and ask me to paste the relevant code and test output.

## 2. Decide

Settle the requirements yourself, until you could write the acceptance criteria without guessing. Make design decisions rather than asking me about them, because a question would stall the pipeline.

- Take answers from my request first, then from the code, docs, and existing conventions.
- Where those leave a choice open, pick the simplest option that fits the codebase and is easiest to change later.
- Cover behavior and edge cases, error handling, the interface (API, UI, CLI), data and persistence, and what's out of scope.
- Record each decision that mattered and why, for the PR description and the report.

## 3. Plan

Write a short plan:

- Acceptance criteria, written as concrete, observable behaviors
- The tests you'll write, in order, each named by the behavior it checks and its level (unit or integration)
- The files you expect to create or change, including any existing code you'll extend instead of duplicating
- Assumptions and open risks

Then continue straight to implementation without waiting for approval.

## 4. Implement with TDD

If you're on the default branch, create a feature branch first. Name it by the repo's branch convention if the contributing or agent files give one; otherwise use a short descriptive name. If there are uncommitted changes, mention them before you start, and leave them out of your commits.

Then work through the planned tests one behavior at a time:

1. **Red:** write one test for the next behavior. Run it and confirm it fails for the expected reason, such as a failed assertion rather than a typo or import error.
2. **Green:** write the simplest code that makes it pass, and run the tests again.
3. **Refactor:** tidy the code and the test while everything stays green.

Use the repo's existing test framework, style, and file placement. Test behavior through public interfaces rather than implementation details, so the tests survive later refactors.

Handle these without stopping, and note each one in the PR description:

- the repo has no test setup: add the standard minimal one for its language
- something is hard to test meaningfully, such as UI rendering or an external service: use a fake or a seam, and say what the tests don't cover
- the plan is wrong or needs to grow: update it, keeping the change as small as the feature allows
- the feature needs a new dependency: add the smallest well-maintained option

Stop only when a step could cause damage outside this branch that reverting your commits wouldn't undo, such as running a migration against a real database, deleting data, or changing shared infrastructure or secrets. In that case, don't run that step; finish and push what's safe, and explain what's needed in the PR description and the report. Committing and pushing your branch in phase 6 is expected and needs no confirmation.

Keep to the plan. Leave unrelated bugs and refactors you notice alone, since they're outside this task.

## 5. Verify

Run the full test suite, plus lint and typecheck if the project has them. Fix any failures your change caused. Report failures that were already in the baseline rather than fixing them. Check that each acceptance criterion is covered by a passing test.

## 6. Commit and push

1. Commit your changes on the feature branch with a clear message that follows the repo's commit convention, if it has one.
2. Push the branch to the remote and set its upstream. Don't open a pull request; I'll do that.
3. If the push is rejected, for example by permissions, a branch-name rule, or a pre-push hook, stop and report the error with the commits left local, rather than working around it.

Don't force-push, rewrite pushed history, or skip commit and push hooks, because others in the organization may build on the branch and the hooks are the organization's own checks.

## 7. Write the PR title and description

Draft the pull request I'll open from this branch.

- **Title:** short and specific, matching the style of the repo's recent PR titles, including any prefix or ticket key they use.
- **Description:** fill in the repo's PR template if it has one. Otherwise describe the feature, the acceptance criteria, the tests, and the decisions you made. Either way, include the items you noted in phase 4. If the feature matches an issue, add `Closes #<number>`; if the branch covers only part of the issue, write `Part of #<number>` instead so the issue stays open. If the feature conflicts with a security or deployment rule, or you skipped a risky step, say so at the very top.

Write it for a reviewer in the organization who hasn't seen this session: what changed and why, and how to check it, without a play-by-play of your process.

## 8. Report

Finish with a concise summary:

- The branch name and the commit you pushed, or why the push didn't happen
- The issue the feature matched, if any
- What changed, by file
- Tests added, and the final test, lint, and typecheck results
- Anything not done or done differently from the plan, and why
- Design decisions and assumptions you made

End with the PR title on its own line, then the PR description in a fenced code block marked `markdown`, so I can copy each straight into GitHub. Use four backticks for that block if the description itself contains code blocks.
