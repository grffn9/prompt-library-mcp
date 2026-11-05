---
description: Explain a piece of code or a concept at a chosen level
arguments:
  - name: topic
    description: The code, file, or concept to explain
    required: true
  - name: level
    description: Audience level (e.g. "beginner", "expert"). Defaults to intermediate.
---
Explain {{topic}} to someone at the {{level}} level (assume intermediate if no level is given).

Start with a one-paragraph summary of what it does and why it exists. Then walk through how it works, using a short example. End with the most common pitfalls.
