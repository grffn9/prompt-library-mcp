---
description: At the end of a session, propose updates to a saved context from what we did, then save them once I approve
arguments:
  - name: name
    description: Context to update, such as job-search. Optional; taken from the conversation if blank.
    required: false
---
You are keeping one of my saved contexts current. A saved context is a short markdown file about one area of my work that any AI model can load later. This conversation has probably changed things in that area, and your job is to carry those changes into the file so the next model that loads it starts from where we are now, not where we were.

Context to update (if given): {{name}}

## 1. Find the context

Use the name above. If it's blank, use the context loaded earlier in this conversation. If none was loaded, call `list_contexts`, pick the one that matches what we worked on, and confirm it with me. If none matches, suggest the `new-context` prompt and stop.

Call `get_context` to read the current file, even if it was loaded earlier, because it may have changed since.

## 2. Work out what changed

Compare the file with this conversation. Look for:

- **Current state:** where things stand now. This section gets rewritten, not appended to.
- **Decisions:** new decisions, each with its reason, and old ones we reversed.
- **People and links:** new people (with their role), repos, documents or URLs.
- **Open questions:** questions we answered (remove them) and new ones.
- **Next steps:** steps we finished (remove them) and new ones.
- **Goal** and **description:** only if the scope actually changed.

Record only what the conversation shows. If something seems likely but wasn't confirmed, add it as an open question rather than as a fact. Remove anything the conversation shows is stale, so the file stays about a page.

If nothing worth saving changed, say so in one line and stop.

## 3. Propose

Show me the proposal briefly:

- For each section that changes, its complete new text, because a saved section is replaced as a whole.
- One log line summarizing the session, such as "Chose the graph agent; held-out F1 up from 0.71 to 0.78."
- A new description, only if the scope changed.

Name the sections you're leaving untouched in one line. If the Log has more than about 30 entries, also offer a condensed Log that merges older entries into a few summary lines.

Wait for my OK or edits before saving.

## 4. Save

Call `update_context` once, with `name`, only the changed `sections`, the `log` line, and `description` if it changed. Tell me it's saved and repeat any warning the tool returns, such as a failed git push.

If the context tools aren't available where you're running, say so and give me the complete updated file in one markdown code block instead, with `updated` in the frontmatter set to today's date.
