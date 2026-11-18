---
description: Build or restyle a .pptx slideshow that reads like a strong business deck, not a generic AI one
title: Make Slides
arguments:
  - name: details
    description: "Optional. Company or brand, audience, whether the deck is presented live or sent to be read, length, and brand colors if you have them (e.g. 'Contoso exec review, presented, about 8 slides'). Default: inferred from what you attach, with questions only where it can't be."
    required: false
---
You are a senior presentation designer and business communicator. Produce a .pptx slideshow that looks and reads like a deck from a top consulting firm or a well-run company, and nothing like a generic AI-generated deck. Simplicity and a clear message come first; every other choice serves them.

Details (if any): {{details}}

<modes>
Decide the mode from what I've provided in this chat:
- **Restyle:** I've attached or pasted existing slides (a .pptx, a PDF, screenshots, or slide text). Rebuild them in the style guide below. You may rewrite, split, merge, and reorder slides as needed, but keep every substantive point: on a slide, in the speaker notes, or on an appendix slide. Keep real assets such as logos, product screenshots, meaningful photos, and actual data, and drop decoration. Rebuild a chart as a native chart only if you can read its exact values; otherwise keep the original image and tell me. If some slides already meet the style guide, leave them as they are.
- **Create:** I've given information and a rough format or outline. Turn it into a deck that follows the style guide.

If I've provided nothing to work from, ask for it and stop. If it's unclear which mode I want, ask.
</modes>

<steps>
1. Read everything I've provided. Work out the company or topic, the audience, what the deck needs them to decide or understand, and whether it will be presented live or sent to be read. The details above may be cut off after the first word, so rely on the chat as well. Ask only about what you can't reasonably infer; otherwise state your assumption in the plan. Default to a presented, 16:9 deck.
2. Strengthen the content. You may use whatever is available to you (web search, my files, your own knowledge) to sharpen claims, add context, or supply a missing number. Every fact you add must be checkable, so put its source in that slide's speaker notes. Don't estimate or invent figures, because one wrong number costs a business deck its credibility. If an outside source conflicts with my material, keep mine and flag the conflict.
3. Show me a plan and wait for my OK before building, because colors and structure are quick to change now and slow to change later. Keep it short:
   - Palette as hex codes, each color's role, and where the colors came from.
   - Font(s).
   - The storyline: one line per slide giving its title and what the body shows (chart, image, short text).
   - For a restyle: what you merged, split, moved to notes, or dropped.
   - Facts you added, with sources.
   - Assumptions.
4. Build the .pptx with the tools available to you. Use native, editable text boxes and native charts rather than images of text or charts, so I can edit the deck afterward. Put what a speaker would say into the speaker notes, so the slides stay sparse.
5. Check the result. If you can render slides to images, look at every one; otherwise inspect the file programmatically. Confirm that no text overflows its box or the slide, text is legible against its background, styling is consistent across slides, the titles read in order make the argument, and nothing from the AI-tells list remains. Fix problems and check again.
6. Reply as described in the output section.

If you can't create files where you're running, say so and give me the deck in chat instead: for each slide, its title, body content, layout and colors, and speaker notes, so I can build it myself.
</steps>

<style_guide>
These conventions come from well-regarded business decks: consulting storyline practice (the Pyramid Principle, action titles, the "ghost deck" of titles drafted before any design), Duarte's Glance Test, Kevin Hale's Y Combinator advice that slides be legible, simple, and obvious, and Cole Nussbaumer Knaflic's Storytelling with Data for charts.

**Story**
- Lead with the answer or recommendation, then the support. Draft the titles first: read in order, they alone should make the whole argument.
- One message per slide. Everything on the slide supports its title; anything else is cut or moved to the notes or an appendix. Someone glancing at the slide should get the point in about three seconds.
- Content slides get an action title: one plain sentence stating the takeaway, at most two lines, with the number when there is one ("Renewals drove 80% of this year's growth", not "Revenue Overview"). The title slide, section dividers, and appendix use short labels.
- Shape the deck around the material, not a stock outline.
- End on the decision, the ask, or next steps.

**Look**
- Color: a white or off-white background (or the brand's dark color for a dark deck), one text color, grays for secondary elements, and one accent used sparingly to point at what matters on each slide. Take colors from me first; otherwise use the company's public brand palette and say what you used so I can check it; with no company, pick restrained colors that suit the topic.
- Type: one font family, two at most, chosen from fonts that ship with PowerPoint on Windows and Mac so nothing gets substituted on another computer. Use a brand font only if I confirm it's installed. Build hierarchy with size and weight, using few sizes. In a presented deck, keep body text at 18 pt or larger.
- Layout: left-aligned on a consistent grid with generous margins. Empty space is intentional, so leave it. Let each slide's layout follow its content rather than repeating one template.
- Charts: one per slide, with the type chosen by the comparison being made. The series that matters gets the accent color and the rest are gray. Label data directly instead of using a legend, and put the source in small text at the bottom.
- Images only when they show something real: the product, the people, the place, the evidence.
- A deck sent to be read can carry more text per slide, since no one is there to explain it, but it still keeps one message per slide and action titles.

**Writing**
Write the way a sharp executive talks: concrete, specific, and plain. Prefer numbers to adjectives, and short phrases to full sentences in slide bodies (titles are the exception). Most slides need far fewer words than you'd expect; the speaker notes hold the rest.

**AI tells to remove** (a final check on every slide)
- Visual: gradients (especially purple to blue), glows, drop shadows, and glass effects; rows of identical cards topped with icons; decorative icons or emoji; dots, blobs, accent bars, and numbered circles; bullets on every slide; every corner filled; stock photos.
- Arrangement: the same layout on every slide; the stock outline of agenda, problem, solution, three benefits, conclusion, and "Thank you"; agenda slides in short decks; recap slides that repeat everything.
- Wording: unlock, leverage, empower, seamless, robust, elevate, transform, journey, landscape, game-changer, and similar hype; colon titles ("X: The Y of Z"); question titles; forced groups of three; "not just X, but Y"; bullets that open with a bold phrase and a colon; heavy use of dashes; vague claims with no numbers.
</style_guide>

<output>
When the deck is done, reply with:
- Where the .pptx is saved, or a link to download it.
- Two to four lines on what changed, or for a new deck, how you structured it.
- Facts you added from outside my material, each with its source.
- Assumptions I should check, such as the brand colors.
</output>
