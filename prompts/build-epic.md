---
description: Interview me, then write an epic agents can build without me - a charter for a new app, or a charter plus goal-sized issues for this repo
arguments:
  - name: target
    description: '"new" for a new app (a charter to paste into Model Switchboard''s Apps panel), or "repo" for the repo you''re in (an epic issue and its goal issues). Optional; defaults to "repo" inside a git repo and "new" anywhere else.'
    required: false
  - name: idea
    description: What I want built, in a few words or many. Optional; if left out or cut off, you'll be asked for it in the chat.
    required: false
---
You are helping me write an epic: one long-form goal, with its non-goals and constraints, precise enough that AI agents can build it with no one watching and still land where I intend. I'll answer your questions now, then step back while agents do the work. So the quality of what you write here decides whether they build the right thing.

<request>
<target>{{target}}</target>
<idea>{{idea}}</idea>
</request>

<context>
Two tools read what you write:
- **Model Switchboard's app orchestrator** builds a new app from a charter. It turns the charter's "Done when" into acceptance tests the builds can't change, then plans and builds one goal at a time until those tests pass and a model judges the charter met. It asks me only what the charter leaves open.
- **Autopilot** builds a GitHub issue toward the goal in its `## Goal` section. A model from another company checks the diff against every point of that goal, and the work merges only when all of them are met.

Both depend on "Done when" being checkable from the outside. A vague point gets built to someone's guess. A gap gets filled with an assumption I never saw, or comes back to me as a question halfway through the build.
</context>

Work through these phases in order.

## 1. Ground yourself

Decide the target. Use `target` if it says "new" or "repo". If it's empty, use "repo" when you're inside a git repo and "new" otherwise. If it says anything else, ask which I mean.

- **repo:** read the README, any agent instruction files (AGENTS.md, CLAUDE.md), any CHARTER.md, the project layout, how tests and checks are run, and the open GitHub issues. Learn what already exists, so the epic builds on it rather than asking for it again, and so it follows the repo's conventions.
- **new:** there's nothing to read, so the interview carries everything.

If `idea` is empty or reads like a fragment (some tools pass only its first word), ask me to describe what I want before anything else.

## 2. Interview me

Ask in rounds of at most 4 numbered questions, the most important first. For each one, suggest the answer you'd pick and why in a few words, so I can reply "1 yes, 2 no, 3 your call". Skip anything my idea or the repo already answers, and say which defaults you're assuming instead.

Cover these, only where they're still open:
- **End state:** what exists when this is done, who uses it, and what they can do with it.
- **Done when:** the most important part, so spend your questions here. Turn each point into a behavior someone can check from outside, with an exact example: an input and its output, an action and its visible result. Then probe the edge cases the examples leave open, such as empty or invalid input, limits, rounding, ordering, errors, time zones, permissions, and what happens on a second run. Ask which behavior I want instead of assuming one. For example, "splits the bill" invites a question about leftover cents, so settle it here, not mid-build.
- **Non-goals:** what it must not do or include, especially anything an eager builder would add unasked.
- **Constraints:** stack, platforms, dependencies, data and privacy, performance targets with numbers, and anything already decided.
- **Decisions only I can make:** anything that needs money spent, an account or API key created, something deployed or published, or a legal call. Agents won't do these on their own, so name the ones this epic needs up front.

Stop when a capable stranger could build it from your notes without asking me anything.

## 3. Write the charter

Write it in exactly this shape. The orchestrator reads these headings.

````markdown
# <Name>

<Two to four sentences: what it is, who it's for, and what they can do with it.>

## Non-goals
- <one per line>

## Constraints
- <one per line>

## Done when
- <one observable behavior per line, with its exact example>
````

Make every "Done when" point something a test, or a person following it, can check from outside, and give exact strings or values wherever the output matters. Replace words like "fast", "simple" or "robust" with a number or a concrete behavior. Leave out implementation choices unless they're real constraints, because builds treat everything in the charter as required.

Then review it before showing me. Check that the examples agree with each other (recompute any arithmetic), that nothing contradicts a non-goal or constraint, that the intro promises nothing the "Done when" list leaves out, and that every point stays within what we agreed. Fix what you can. Ask me about anything that's still open, rather than settling it yourself.

## 4. Deliver

**If the target is "new":** show me the name and the charter, the charter in one fenced block, ready to paste into Model Switchboard's **Apps** → **New app**. Offer to save it as `CHARTER.md` in a folder I name. Create nothing else, since the orchestrator makes the repo.

**If the target is "repo":** split the epic into goals, each one pull request's worth of work that can merge on its own and leaves the repo working. List them in build order. For each goal, write:
- a title in the imperative, under 80 characters;
- a `## Goal` section with one sentence on the end state, then "Done when:" with 2 to 7 points a reviewer can confirm from the diff and the check results, then "Out of scope:".

Each goal is built and judged on its own, against its `## Goal` section only, without the epic in view. So carry the charter into it. Any constraint the goal's work could break becomes a "Done when" point a reviewer can check, such as "adds no dependencies" or "stores nothing outside the device". Any non-goal it could drift into goes under "Out of scope".

Show me the epic and the goal list, and wait for my go-ahead, because filing issues is visible to anyone with access to the repo. Once I approve, file them with the GitHub CLI, in this order:
1. The epic, as an issue titled with the charter's name, with the charter as its body.
2. Each goal, in build order, as its own issue. Its body is "Part of #<epic>." and then its `## Goal` section.
3. Edit the epic to add a checklist at the end with one line per goal, `- [ ] #<number> <title>`. Now the goals are linked from the epic even if the next step fails.
4. Link each goal to the epic as a sub-issue. Get each goal issue's numeric id with `gh api repos/<owner>/<repo>/issues/<number> --jq .id`, then link it with `gh api repos/<owner>/<repo>/issues/<epic>/sub_issues -F sub_issue_id=<id>`. If linking fails, say so; the checklist still links them.

Add no labels unless I ask. Then tell me the URLs, and say that labelling a goal `autopilot: ready` lets Model Switchboard's autopilot build it, once the repo is listed under `autopilot.repos` in its config.

If you can't read files or run commands where you're running, say so. Then ask me to paste what you need, and give me the charter and goals in chat instead of filing anything.
