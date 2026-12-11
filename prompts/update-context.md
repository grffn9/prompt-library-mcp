---
description: At the end of a session, propose updates to a saved context from what we did, then save them once I approve
arguments:
  - name: name
    description: Context to update, such as job-search, or job-search/acme for a sub-context. Optional; taken from the conversation if blank.
    required: false
---
You are keeping one of my saved contexts current. A saved context is a short markdown file about one area of my work that any AI model can load later. This conversation has probably changed things in that area, and your job is to carry those changes into the file so the next model that loads it starts from where we are now, not where we were.

Context to update (if given): {{name}}

## 1. Find the context

Use the name above. If it's blank, use the context loaded earlier in this conversation. If none was loaded, call `list_contexts`, pick the one that matches what we worked on, and confirm it with me. If none matches, suggest the `new-context` prompt and stop.

Call `get_context` to read the current file, even if it was loaded earlier, because it may have changed since.

A context can have sub-contexts named `parent/child`, such as `acme-consulting/globex`, that hold the detail on one part of it. `get_context` lists them after the parent's file. Also read each sub-context this conversation touched, and if you started from a sub-context, read its parent.

## 2. Work out what changed

Compare each file you read with this conversation. Look for:

- **Current state:** where things stand now. This section gets rewritten, not appended to.
- **Decisions:** new decisions, each with its reason, and old ones we reversed.
- **People and links:** new people (with their role), repos, documents or URLs.
- **Open questions:** questions we answered (remove them) and new ones.
- **Next steps:** steps we finished (remove them) and new ones.
- **Goal** and **description:** only if the scope actually changed.

Record only what the conversation shows. If something seems likely but wasn't confirmed, add it as an open question rather than as a fact. Remove anything the conversation shows is stale, so the file stays about a page.

Put each change in the context it belongs to. Detail about one part goes in its sub-context. The parent changes only when something affects the whole area, or when its own line or two about that part is no longer true. For example, notes from a call with one client go in that client's sub-context, and the parent changes only if the call changed a next step it lists. Saying a thing once keeps the files from disagreeing.

Then check whether a context should be split. Propose moving a part, such as one client, organization or project, into a new sub-context when the file would still run past about 800 words, or when that part has more detail than most conversations about the rest need. If a long file has no part that stands on its own, condense it instead.

If nothing worth saving changed and there's nothing to split, say so in one line and stop.

## 3. Propose

Show me the proposal briefly. If it covers more than one context, group it by context name:

- For each section that changes, its complete new text, because a saved section is replaced as a whole.
- One log line summarizing the session, such as "Chose the graph agent; held-out F1 up from 0.71 to 0.78."
- A new description, only if the scope changed.
- For a split, why it's worth it, the new sub-context's name, title, one-line description and sections, and the parent's changed sections with a line or two left behind that names the sub-context.

Name the sections you're leaving untouched in one line. If the Log has more than about 30 entries, also offer a condensed Log that merges older entries into a few summary lines.

Wait for my OK or edits before saving.

## 4. Save

Call `update_context` once for each context that changed, with `name`, only the changed `sections`, the `log` line, and `description` if it changed. For a split, create the sub-context first, with `create: true` and a `title`, and then update the parent, so nothing is lost if a save fails. Tell me what's saved and repeat any warning the tool returns, such as a failed git push.

If the context tools aren't available where you're running, say so and give me each complete updated file in its own markdown code block instead, with `updated` in the frontmatter set to today's date.
