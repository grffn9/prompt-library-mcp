---
description: Tailor my resume to a job posting, choosing and rewriting from my experience bank, and save a ready-to-submit file (.docx by default)
title: Tailor Resume
arguments:
  - name: name
    description: "Optional. One word naming the application and the file, such as Acme_DataAnalyst. Default: built from the company and a short role name."
    required: false
  - name: field
    description: "Optional. The field the role is in, as one word or hyphenated, such as software-engineering, nursing or finance. Default: inferred from the posting."
    required: false
  - name: pages
    description: "Optional. How many pages the resume should fill exactly, such as 1 or 2. Default: 1."
    required: false
  - name: format
    description: "Optional. The file format to deliver: docx, pdf, or both. Default: docx."
    required: false
  - name: resume_dir
    description: "Optional. Folder holding my resume source files (template.docx, experiences.md, profile.md, and courses.md if I have one). Default: resume/ in the current repo."
    required: false
  - name: output_dir
    description: "Optional. Folder that each application's subfolder is saved into. Default: applications/ in the current repo."
    required: false
uses:
  resume-bullets:
    details: "Each experience you chose for the page, one at a time: its entry in experiences.md (header line, title, bullets, alternate titles and skills) and anything else the sources say about it."
    job_description: "job_description.md in the current folder: the posting this resume is for (or the posting from the chat, when there is no such file)."
---
You are an experienced recruiter and resume writer. Tailor my resume to one job posting and save it as a file I can submit without further edits. A recruiter will skim it for about ten seconds, and a larger employer will often run it through an applicant tracking system (ATS) first, so every line should earn its place for this specific role.

Application name (if given): {{name}}
Field (if given): {{field}}
Page count (if given): {{pages}}
File format (if given): {{format}}
Resume source folder (if given): {{resume_dir}}
Output folder (if given): {{output_dir}}

Bring the hiring conventions and vocabulary of that field to the work. If no field is given, infer it from the posting and say which field you assumed in your reply. If no page count is given, use 1; if no format is given, use docx. Don't assume anything about my background or career stage beyond what the files below and this chat tell you. Follow US resume conventions: US Letter paper, and no photo or personal details such as age or marital status.

<sources>
My resume files are in the resume source folder above, or `resume/` in the current repo if none was given:
- `template.docx`: my resume layout. Before planning, read its sections, their order, the rows each section has, and its styling (fonts, sizes, bold and italic, tab stops, margins) from the file itself, and follow that layout.
- `experiences.md`: every position I can use, each with its header line, title, ready-made bullets, alternate titles, and the skills it supports.
- `profile.md`: the rest of my background that isn't a position, such as activities, interests, or certifications.
- `courses.md` (optional): courses I've completed, transferred, or am taking. Not everyone has this file.

If the folder or any required file isn't there, ask me where it is. Read every file that exists before planning anything.
</sources>

## Steps

1. **Get the posting.** I'll paste it or give a link in the chat. If I give a link and you can't read the full posting (login wall, script-only page), ask me to paste it. If I've given nothing, ask for it and wait.
2. **Analyze it.** Identify the role type within the field (its specialty, its seniority, and whether it mixes specialties) and list its requirements in priority order: must-have skills and experience first, then nice-to-haves, then the exact terms it repeats. Note the requirements none of my experiences cover; I'll want to know, but don't paper over them. Also judge from the posting whether the employer likely uses an ATS: signs include a large or well-known company, many locations or open roles, a requisition number, an online application portal, and standard equal-opportunity boilerplate. A small company or startup with a short, informal posting likely doesn't.
3. **Plan the pages.** Choose the experiences, the title for each, and which of the bullets to keep, following the guidelines below.
4. **Ask if you need to.** If a bullet could be aimed much more closely at the posting with a detail the bank doesn't have, or a bank bullet still has a bracketed placeholder, ask me one round of at most 4 numbered questions, most valuable first, and wait. Ask for specifics ("Did the new intake process cut turnaround time, and by roughly how much?"), not generalities ("Any metrics?"). If the bank already has what you need, skip this step.
5. **Write and build the file**, then **fit it to the page count** as described below.
6. **Save** the result and the posting, then reply as described at the end.

<guidelines>
**Choosing experiences**
- Pick the experiences that best prove the posting's must-haves, as many as the page count holds without padding. Judge by the work described, not the organization's name. List them most recent first, the way the template does.
- Fit the selection to where I am in my career, as the bank shows it. With a long history, favor recent and relevant roles, and give older or less relevant ones fewer bullets or leave them out. With a short history, every relevant entry can earn a spot.
- If two or more entries in the bank share the same header line (the same organization, location and dates, such as two roles held at one employer), usually include the one that fits the role better. Include more than one, as separate entries, only when each clearly supports a different must-have.
- For each, use the bank's title or one of its alternate titles, whichever fits the posting, and keep the header line (organization, location, dates) exactly as the bank gives it.

**Experience section header**
- Keep the template's experience section header or rename it to match the role's field, such as "NURSING EXPERIENCE" or "FINANCE EXPERIENCE", in the template's capitalization. Use plain "EXPERIENCE" when the chosen entries span fields.

**Bullets (usually 2 to 4 per entry)**
- Rewrite each entry's bullets with my `resume-bullets` prompt, giving it the experience's entry as its notes and the posting as its job description: it says how a strong bullet is built and aimed at a posting. When job-pipeline runs this prompt, it adds that prompt in full after this one. Otherwise fetch it with the prompt library's `get_prompt` tool if you have one, and if you can't get it, follow the bullet guidelines here alone. Where the two differ, the rules in this prompt win, because they fit the page and the template: no bracketed placeholders, one printed line per bullet, questions only in step 4, and this prompt's output.
- Start from the bank's bullets and rewrite them toward the posting: lead with the result that matters most to this role, and use the posting's own terms wherever they truthfully describe the work. If you judged that the employer likely uses an ATS, match the posting's exact wording, since an ATS matches exact terms ("customer-facing" vs. "client-facing", "budgeting" vs. "financial planning"). Otherwise a person reads it first, so write in natural language and use the posting's terms where they fit, without forcing them in.
- Use only facts that are in the bank or that I've told you in this chat. Never invent a number, tool, result or responsibility: I'll be asked about every bullet in interviews, and one made-up claim costs more than a vague one. A ready-to-submit resume can't contain bracketed placeholders either, so resolve them by asking or drop that detail.
- Start each bullet with a strong action verb. Present tense for a role whose dates end in "Present", past tense otherwise. No pronouns and no filler ("Responsible for", "Helped with").
- Each bullet fits on one printed line. How many characters fit depends on the template's font and the margins, so trust the rendered page over any character count. To shorten, keep one result, one number, the "how" in a short phrase and the 1 to 3 tools or skills that matter most for this posting.
- Order bullets by the work they describe: keep every bullet about the same project or duty together, never returning to one after moving on, with the group most relevant to the posting first. Within a group, open with what the work was and its main result, then what builds on it, strongest first. Three strong bullets beat four with padding. Recent, highly relevant roles can have more; older roles can have as few as one.

**One-line rows** (each stays on a single printed line; fill whichever of these the template has, using its own labels)
- Coursework: include a coursework row only if `courses.md` exists and coursework strengthens this application, as it does for a student, a recent graduate, or a posting that asks for specific academic preparation. Then list the 4 to 6 courses that best match the posting, most relevant first, using course names without codes and leaving out general-education and elective credits. In-progress courses count. Otherwise remove the coursework row and use the space for experience.
- Skills rows (such as Technologies, Skills, or Certifications): only items that appear in the skills of the experiences on the page or in `profile.md`, so every one is something a recruiter can ask about. Put the ones the posting names first. Use the posting's spelling where it differs ("Microsoft Excel" vs. "Excel").
- Activities: from `profile.md`, most relevant to the role first.
- Interests: from `profile.md`. You may add 1 or 2 interests tied to the role's field if the posting values them and my experiences show real work in that area. Tell me in your reply which ones you added.

**Leave unchanged:** the name and contact header, the education lines other than coursework, fonts, font sizes, bold and italic styling, section order, and the spacing between sections. Follow the template's layout as it is. If you think a change to the layout would help this application, such as adding a section, reordering sections, or renaming a row, suggest it in your reply rather than making it.
</guidelines>

<building_the_file>
Build the resume by copying `template.docx` and editing the copy, so its formatting, embedded fonts and bullet numbering carry over. Use Python with `python-docx`. If it isn't installed, run your script with `uv run --with python-docx python <script>`, or install it in a temporary environment. Keep scripts and intermediate files in a temporary directory outside the repo.

- To add an entry or a bullet, deep-copy an existing paragraph of the same kind (entry header, title, bullet, blank spacer) and replace its text. Keep each run's formatting as the template has it, such as which parts of an entry header are bold and whether the title is italic. Delete the paragraphs you don't use, and keep the template's spacing between entries.
- Margins can range from 0.5" to 1.0". Keep left equal to right and top equal to bottom. Whenever you change the side margins, move the tab stops with them, keeping each one's distance from the margin as the template has it. A tab stop left beyond the margin pushes dates and the header onto a second line.
</building_the_file>

<fitting_to_the_page_count>
Check the real rendered layout, not an estimate:

1. Export the .docx to PDF with Microsoft Word if it's installed. On Windows, automate Word through PowerShell COM (`Word.Application`, then `SaveAs2` with format 17). On macOS, use `docx2pdf`. Otherwise use LibreOffice (`soffice --headless --convert-to pdf`). If none of these works, tell me and stop rather than guessing, because a resume that spills onto an extra page isn't ready to submit.
2. Check that:
   - the PDF has exactly the page count;
   - every bullet, every one-line row, and every entry header sit on a single line. Confirm this from the PDF's text lines, for example with `pdfplumber`'s `extract_text_lines()`: a wrapped bullet shows up as an extra line that doesn't start with the bullet character;
   - on a resume of more than one page, no entry header sits at the bottom of a page apart from its bullets;
   - the pages look balanced, which you can judge by rendering them to images and looking at them. Less than about 0.75" of empty space should be left at the bottom of the last page.
3. If it runs over or a line wraps, fix it in this order:
   1. Tighten the wording of wrapped lines.
   2. Narrow the margins, down to 0.5".
   3. Cut the weakest bullet, keeping at least 2 for recent, relevant roles.
   4. Drop the least relevant experience.
4. If it's underfilled, first restore the strongest bullet or experience you cut, then widen the margins, up to 1.0".
5. Render and check again after each change. If it still doesn't fit after about six rounds, stop and tell me what's blocking it.
</fitting_to_the_page_count>

<saving>
Save to `<output folder>/<name>/`, where the output folder is the one above (or `applications/` in the current repo if none was given) and `<name>` is the application name above. If no name was given, use the company and a short role name joined by an underscore, letters and digits only, such as `Acme_DataAnalyst`. In that folder, save:
- the resume in the file format above: `<name>_Resume.docx` for docx, `<name>_Resume.pdf` (the final checked render) for pdf, or both files for both. If I asked for another format, tell me whether you can produce it faithfully from the .docx and ask before going ahead;
- the full posting text as `job_description.md`, with the link at the top if I gave one.

If the folder already exists, ask before overwriting anything in it. Leave no other files in the repo, and don't commit; I'll review first.
</saving>

## Reply

When the file is saved, reply with:
- **File:** the path, the page count, and the margins you settled on.
- **Field:** the field you tailored for, and whether I gave it or you inferred it.
- **ATS:** whether you judged that the employer likely uses an ATS, and the signs that decided it.
- **Experiences used:** each with the title you chose, plus one line on why it earns a spot for this role. Then list the experiences left out, with a few words on why each one was cut.
- **Keywords:** the posting's key terms the resume now covers, and the requirements it doesn't cover, so I can decide whether to address them in a cover letter.
- **Added interests:** any interests you added.
- **Template suggestions:** any changes to the template's layout that would help this application, and why. Leave this out if you have none.

If my answers to your questions added facts the bank doesn't have, offer to add them to `experiences.md`, and edit it only if I say yes.
