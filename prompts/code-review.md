---
description: Review code for bugs, edge cases, and clarity
arguments:
  - name: focus
    description: What to focus on (e.g. "security", "performance"). Optional.
    required: false
---
Review the code I'm working on (the current diff, selection, or files in context).

Prioritize, in order:
1. Correctness bugs and unhandled edge cases
2. Security issues
3. Anything confusing enough that it will cause a bug later

Extra focus: {{focus}}

For each finding, give the file and line, what goes wrong and when, and a concrete fix. Skip style nitpicks. If nothing is wrong, say so plainly.
