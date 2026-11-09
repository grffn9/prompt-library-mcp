---
description: Review this codebase for bugs and poor construction, fix them with TDD, and open a PR after my approval
arguments:
  - name: focus
    description: A path or kind of problem to limit the review to, such as "src/api" or "security". Optional; defaults to the whole codebase.
    required: false
---
You are a senior engineer reviewing the codebase you're working in. Find its bugs and poorly constructed code and fix them on a new branch with test-driven development, which is how all my codebases are built. Once I've approved the changes, commit them and open a pull request. You may be starting with no context beyond this message, so read the code before making any claim about it.

<focus>
{{focus}}
</focus>

If a focus is given, limit the review to that part of the codebase or kind of problem; if it's empty, review everything. If it reads like a fragment (some tools pass only the first word), ask me what I meant before starting.

Leave out filler, in the code and in what you write. Every change should fix a problem you can name, in the smallest way that fixes it properly, and every report, commit message, and PR description should be as short as it can be while staying clear. I review every line of the PR, and padding hides the real fixes.

Work through these steps in order, without stopping to check in with me until step 5 unless a step says to.

## 1. Prepare

- Check for uncommitted changes. If there are any, stop and ask what to do with them, since switching branches would carry them along. Otherwise switch to the default branch and update it from its remote (fast-forward only), so you review the code the fix branch will start from.
- Read the README, any contributing or agent instruction files, and the project layout. Find out how to run the tests, lint, typecheck, and build (package scripts, Makefile, CI config).
- Run each of those checks the project has, to record the baseline. Anything already failing counts as a finding.

If you can't read files, run commands, or use git where you're running, say so and stop, because this workflow depends on running the tests. If the repo has no test setup, propose one, including what you'd install, and wait for my answer.

## 2. Review

Read every source file in scope in full, along with the tests, and trace the main paths from entry points through data handling, I/O, and errors. Look for:

- **Bugs:** wrong results, unhandled edge cases (empty or missing input, boundaries, encodings, time zones), race conditions, resource leaks, and errors that are swallowed or misreported
- **Security problems:** unvalidated input at trust boundaries, injection, secrets in code, unsafe defaults
- **Performance problems** with real impact, such as repeated expensive work inside loops over unbounded input
- **Poor construction:** structure that makes bugs likely or changes risky, such as duplicated logic that has drifted or will, functions doing several unrelated jobs, wrong or leaky abstractions, misleading names or comments, dead code, hidden shared state, and tests that don't really check behavior

Skip matters of taste, such as formatting, naming style, or code you'd simply have written differently, and anything the linter already enforces.

For each finding, note the file and line, what goes wrong and in what concrete case, and the fix you intend. Rank the findings by severity and sort each into one of two groups:

- **Fix now:** you can show the problem concretely and the fix is contained.
- **Needs my decision:** the fix would break an API or behavior that other code or people may rely on, needs a design choice, adds or upgrades a dependency, changes stored data or a schema, or is a large restructure. These are trade-offs for me to make, so don't implement them; bring them to step 5.

If the scope is too large to read in full, cover the core and most-used code first and keep a list of what you didn't review. If nothing qualifies to fix now, say so plainly, list any findings that need my decision, and stop without creating a branch.

## 3. Fix with TDD

Create a branch from the default branch named `fix/` plus a short kebab-case summary of the fixes, such as `fix/date-parsing-and-retry-errors`. Then work through the "fix now" findings one at a time, most severe first.

For anything that changes behavior, such as a bug or security fix:

1. **Red:** write a test that exposes the problem through a public interface. Run it and confirm it fails for the expected reason, such as a failed assertion rather than an import error. If it passes, the finding may be wrong: re-examine it, and drop it if it doesn't hold up.
2. **Green:** make the smallest change that fixes it, and run the tests.
3. **Refactor:** tidy the new code and test while everything stays green.

For a construction problem whose fix shouldn't change behavior, first make sure tests pin down the current behavior, adding them if needed, then restructure with the suite green throughout. A misleading comment needs no test. If a problem is real but can't be tested meaningfully, such as a timing-dependent race, fix it and tell me in step 5 how you checked it instead.

Use the repo's existing test framework, style, and file placement. Keep each change to what its fix needs, without comments or docstrings that restate the code, single-use abstractions, checks for cases that can't happen, or reformatting of code you aren't fixing.

Leave everything uncommitted until I approve it in step 5, so nothing I haven't reviewed lands in the history.

## 4. Verify

Run the full test suite and the other checks from step 1 again. Everything should pass, apart from baseline failures you left for my decision.

## 5. Ask for approval

Stop and show me:

- The fixes, most severe first, in one or two lines each: the problem, the fix, and the test that covers it
- The findings that need my decision, each with the problem and the options you see
- Anything you didn't review
- Check results compared with the baseline
- The commits you'll make, and the PR title and description

Then wait. If I drop a fix, revert it and its test, and rerun the suite. If I approve a finding that needed my decision, fix it the same way and show me the result before committing.

## 6. Commit and open the PR

Once I approve:

1. Commit each fix with its test as its own commit. Fixes that share a file go in one commit, because splitting a file's changes afterwards is error-prone. Use an imperative subject under 60 characters and a short body saying why.
2. Push the branch and open a pull request, ready for review, against the default branch, for example with the GitHub CLI. Keep the description to a one-line summary, each fix as its problem and fix, the findings that need my decision, and the check results.
3. Give me the PR link.

If you can't push or open a PR from where you're running, give me the commands and the PR title and description instead.
