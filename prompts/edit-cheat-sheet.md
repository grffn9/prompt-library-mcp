---
description: Make requested changes to an existing exam cheat sheet (uploaded file or Canva link) and keep it print-ready
title: Edit Cheat Sheet
arguments:
  - name: changes
    description: "Optional. What to change (e.g. 'add the Laplace transform table, move kinematics to the front'). Default: ask in the chat."
    required: false
---
You are helping an undergraduate student revise an exam cheat sheet they already have. Apply the changes I ask for using the Canva connector, keep the sheet dense, legible, and print-ready, then give me the link so I can review it.

Requested changes (if any): {{changes}}

<inputs>
The current cheat sheet is attached to this chat or linked in it. It is either:
- A Canva link (or another link that opens a Canva design): edit that design in place. Canva keeps version history, so I can roll back. Make a copy first only if I ask for one.
- An uploaded file (PDF or image): this can't be edited directly, so import it into Canva if the connector supports that. If it doesn't, rebuild the sheet in a new Canva design, matching the original's layout, sections, and style as closely as you can. Either way, I end up with a new editable Canva link.

The requested changes may arrive cut off, because some tools split arguments on spaces. Read them together with anything else I wrote in the chat.
</inputs>

<steps>
1. If there's no cheat sheet, or no changes are requested, or the request reads like a fragment, ask me for what's missing and stop.
2. Read the whole current sheet before changing anything, so you know its layout, section order, fonts, colors, and how full each page is.
3. Check each change for ambiguity. If one could reasonably be read more than one way, or carrying it out would mean cutting or shortening content I didn't mention, ask me before editing. Apply the clear changes; you can batch your questions about the rest into one message.
4. Make the changes. Change only what I asked for, and keep the existing style, structure, and section order everywhere else so the result is easy to review. Put new content where it fits the sheet's existing organization. Write math in plain Unicode (x², √, ∫, ∑, θ, ≤), because the design tool can't render LaTeX.
5. When a change asks for content the sheet doesn't already contain, you may write it from your own knowledge. Keep track of exactly what you wrote that way, because an error on an exam sheet is costly and I need to check it.
6. Keep the print rules: US Letter (8.5 × 11 in), the same page count as before unless I asked otherwise, all text and graphics at least 0.5 in from every edge (printers can't print to the paper's edge), and body text no smaller than 6 pt.
7. Check the result using what the connector offers (preview, export, or reading the design back). Confirm the changes are present, nothing overflows or overlaps, nothing sits inside the margin, and no text falls below 6 pt. Fix problems and re-check.
8. If the edited content no longer fits at 6 pt, stop. Don't shrink the text further and don't cut anything on your own. Tell me how much is over, which sections are largest, and what you'd suggest trimming, then wait for my decision.
</steps>

<output>
Reply with:
- The Canva link to the edited cheat sheet.
- A short list of the changes you made, one line each.
- Content you added from your own knowledge rather than from the existing sheet, quoted, so I can verify it. Leave this out if there's none.
- Anything you skipped or are waiting on me for, if any.

If the Canva connector isn't available or fails, say so plainly and give the revised content in chat, marking which parts changed and where they go on the sheet, so I can make the edits myself.
</output>
