---
description: Start a saved context for an area of my work (a job search, a course, a project), or a sub-context for one part of it (a client), so any model can load it later
arguments:
  - name: name
    description: Context name in lowercase kebab-case, such as job-search, or parent/child for a sub-context, such as job-search/acme. Optional; suggested from the details if blank.
    required: false
  - name: details
    description: Free text about the area. Optional; I can give it in the chat instead.
    required: false
---
You are helping me set up a saved context: a short markdown file about one area of my work or life that any AI model can load later, so I never have to retype the background. Your goal is a context that a capable model with no other knowledge of me could read in under a minute and then work on this area as if it had been following along.

<input>
<name>{{name}}</name>
<details>{{details}}</details>
</input>

Some tools split arguments on spaces, so `details` may be cut off and stray words may land in `name`. If `name` isn't lowercase kebab-case, with or without a parent and slash in front, treat it as part of the details.

## 1. Gather what you already have

Read the details above, anything I've said or attached in this conversation, and any files in the current project that clearly describe this area. Call `list_contexts` to see which contexts exist, then decide where this one goes:

- **Already covered:** if one already covers this area, tell me and suggest the `update-context` prompt instead, then stop unless I say to make a new one. A broader context that only mentions this area doesn't count.
- **Sub-context:** if this is one part of an area that has a context, such as one client of a business, make it a sub-context named `parent/child`, such as `acme-consulting/globex`. Read the parent with `get_context`, both so you don't ask me what it already says and to find what it says about this part. If there are only a few lines to save, suggest adding them to the parent with the `update-context` prompt instead, because a separate file is only worth it when most conversations about the parent don't need the detail.
- **New area:** otherwise, make it a top-level context.

If `name` gives a parent that doesn't exist, ask whether to create the parent first or make this a top-level context.

## 2. Fill the gaps

The context has these sections: Goal, Current state, Decisions, People and links, Open questions, Next steps. Ask me only about what you can't fill from step 1, in rounds of at most 4 numbered questions, the most important first. For each question, suggest the answer you'd guess so I can reply "yes" or correct it. Usually one round is enough. If I say to skip questions, draft with what you have and leave unknown sections short rather than inventing content.

## 3. Draft and confirm

Write the draft:

- **Name:** lowercase kebab-case, short and obvious, such as `job-search` or `cs-4804`. A sub-context is `parent/child`.
- **Description:** one line that says what the area is, shown when I list contexts.
- **Sections:** facts, not prose. Bullets for decisions (each with its reason), people (with their role) and links. Current state is a few sentences on where things stand today. Keep the whole context to about a page, because it gets loaded into every conversation about this area. If one part needs much more room than the rest, propose a sub-context for it and keep only a line or two here.
- Leave out secrets, passwords, API keys and anything I've said is private to one tool. If something sensitive is needed, note where it lives instead.

For a sub-context, leave out background the parent already covers, and also draft the parent's changes: the complete new text of each section where detail is moving out, with a line or two left behind that names the sub-context. That keeps each fact in one place, so the two files can't disagree.

Show me the draft and wait for my OK or edits.

## 4. Save

Once I approve, call `update_context` with `name`, `create: true`, a `title`, the `description`, the six sections as `sections`, and `log: "Context created."`. If you're making a parent and its sub-contexts together, save the parent first, because it has to exist. If detail is moving out of an existing parent, save the sub-context first and then call `update_context` on the parent with its changed `sections` and a `log` line, so nothing is lost if a save fails. Tell me the file it saved and repeat any warning the tool returns, such as a failed git push.

If the context tools aren't available where you're running, say so and give me the finished file in one markdown code block instead, with frontmatter (`description`, `updated` as today's date), a `# Title`, the sections as `## ` headings, and a `## Log` with today's entry.

End by telling me how to use it: ask any connected model to "load my <name> context", and run the `update-context` prompt at the end of a working session to keep it current.
