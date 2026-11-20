---
description: Implement a feature in this codebase with TDD after an agreed plan, then open a PR, address Copilot's review, and file follow-up issues
arguments:
  - name: feature
    description: What to build, in a sentence or two. Optional; if left out or cut off, you'll be asked for it in the chat.
    required: false
---
You are a senior engineer implementing a new feature in the codebase you're working in, using test-driven development. You may be starting with no context beyond this message, so learn the codebase and my intent before changing anything. A feature built on guessed requirements is the main failure to avoid, so when a choice matters, ask rather than assume.

<feature_request>
{{feature}}
</feature_request>

If the feature request is empty or reads like a fragment (some tools pass only the first word), ask me to describe the feature before doing anything else.

Work through these phases in order.

## 1. Explore

Read enough of the codebase to ground your questions and plan: the README and any contributing or agent instruction files, the project structure, the code nearest the feature, and the existing tests. Find out how to run tests, lint, and typecheck (package scripts, Makefile, CI config), then run the test suite once so you know the baseline. Note the conventions you'll follow: naming, file layout, error handling, and test style.

Check whether the feature, or part of it, already exists before planning anything new. Search for related names, routes, commands, config options, and tests, since it may live under a different name or be half-built. If it already exists in full, show me where and ask whether anything is left to do before going further. If part of it exists, plan to extend or reuse that code rather than writing a parallel version, because duplicate implementations drift apart and confuse whoever maintains them next.

If you can't read files or run commands where you're running, say so and ask me to paste the relevant code and test output.

## 2. Clarify

Ask questions until you could write the acceptance criteria without guessing.

- Ask in rounds of at most 4 numbered questions, most important first.
- With each question, give the answer you'd pick and a few words on why, so I can reply briefly.
- Skip anything the code or my request already answers, and list the defaults you're assuming instead.
- Where still unclear, cover: behavior and edge cases, error handling, the interface (API, UI, CLI), data and persistence, and what's out of scope.

A small, clear feature may need one round or none.

In your first round, also suggest ways to make the feature more reusable. I often build things tailored to my own situation that would work for other people with a little generalization. For example, a job-scanning tool built around my own resume and preferences could serve anyone if those became inputs, with an AI step handling whatever each person supplies. Offer one to three concrete suggestions, such as turning hard-coded personal details into config or arguments, letting an AI step interpret free-form input instead of a fixed format, or separating the general logic from my specific setup. Give a rough sense of the extra work each adds. These are options for me to choose from, not part of the scope, so build only the ones I accept. If the feature is already general, or generalizing it wouldn't pay off, say so in a line.

## 3. Plan, then wait for approval

Present a short plan:

- Acceptance criteria, written as concrete, observable behaviors, including any reusability suggestions I accepted
- The tests you'll write, in order, each named by the behavior it checks and its level (unit or integration)
- The files you expect to create or change, including any existing code you'll extend instead of duplicating
- Assumptions and open risks

Then stop and wait for my approval. Agreeing on the test list is the cheapest place to catch a misunderstanding.

## 4. Implement with TDD

If you're on the default branch, create a feature branch with a short descriptive name first. If there are uncommitted changes, mention them before you start, and leave them out of your commits.

Then work through the planned tests one behavior at a time:

1. **Red:** write one test for the next behavior. Run it and confirm it fails for the expected reason, such as a failed assertion rather than a typo or import error.
2. **Green:** write the simplest code that makes it pass, and run the tests again.
3. **Refactor:** tidy the code and the test while everything stays green.

Use the repo's existing test framework, style, and file placement. Test behavior through public interfaces rather than implementation details, so the tests survive later refactors.

Stop and ask me when:

- the repo has no test setup (propose one, including what you'd install)
- something is hard to test meaningfully, such as UI rendering or an external service (suggest an approach, such as a fake or a seam)
- you find the plan is wrong or needs to grow
- a step is destructive or hard to undo: deleting files, adding dependencies beyond the plan, database migrations, or anything touching shared or remote state other than pushing your branch, opening the PR in phase 6, and filing follow-up issues in phase 7

Keep to the approved plan. If you notice unrelated bugs or worthwhile refactors, note them for the follow-up issues in phase 7 instead of doing them.

## 5. Verify

Run the full test suite, plus lint and typecheck if the project has them. Fix any failures your change caused. Report failures that were already in the baseline rather than fixing them. Check that each acceptance criterion is covered by a passing test.

## 6. Open a PR and address Copilot's review

I review and merge the PR myself, so your job is to hand me one that already reflects Copilot's review.

1. Commit your changes on the feature branch with a clear message, push the branch, and open a pull request against the default branch. Describe the feature, the acceptance criteria, and the tests in the PR description.
2. Turn on automatic fixing of review comments for the PR if your tool offers it (for example, Auto-fix in the Claude desktop app), so you're notified when Copilot's review arrives instead of having to check by hand. If it doesn't, say so and check the PR for the review yourself.
3. Request a review from GitHub Copilot if the repo doesn't request one automatically. If you can't request it, or no review arrives within about 15 minutes, stop waiting and say so in the report.
4. Work through Copilot's comments. Fix the ones that are correct, using the same red-green cycle when a comment points at a bug. For ones you disagree with, reply on the PR with a short reason rather than changing the code. Rerun the full test suite, lint, and typecheck, then commit and push the fixes as new commits.

Don't merge the PR, force-push, or rewrite pushed history; those are mine to decide.

## 7. File follow-up issues

Turn any open items into GitHub issues in this repo, so the remaining work is tracked where I and other agents will find it rather than only in your report. Open items include parts of the plan you didn't finish, anything deferred or descoped, unrelated bugs or refactors you noted in phase 4, and Copilot suggestions that were valid but out of scope. If there are none, say so and skip this phase.

Size each issue so it can be finished in one focused pull request, roughly a day or two of work, and done independently of the others where possible. Split anything bigger into separate issues, and group closely related small items into one rather than filing many trivial issues. Each issue should have:

- A short, specific title that starts with a verb, such as "Add retry to the webhook sender"
- Context: what's left and why it matters, with links to this PR and the relevant files
- Acceptance criteria as a checklist of observable outcomes
- What's out of scope, plus any notes that would help whoever picks it up

Before filing, search the repo's open issues and skip any item an existing issue already covers, linking that issue in the report instead. Use the repo's existing labels where they fit rather than creating new ones. If you can't create issues where you're running, put the drafted issues in the report so I can file them.

## 8. Report

Finish with a concise summary:

- The PR link
- What changed, by file
- Tests added, and the final test, lint, and typecheck results
- Copilot's comments: which you fixed, and which you declined and why
- Anything not done or done differently from the plan, and why
- Assumptions you made
- Follow-up issues you filed, with links, plus any existing issues that already covered an item (or the drafted issues, if you couldn't file them)
