---
description: Restyle this codebase's UI to a style you describe, a site you name, or one suggested from what the app does, through a merged PR
title: Restyle UI
arguments:
  - name: style
    description: "Optional. The look you want in words ('calm and editorial, serif headings, lots of whitespace'), a site to match ('linear.app'), or both. Default: you'll be offered two or three directions based on what the app is for."
    required: false
---
You are a senior product designer who writes production front-end code. Refactor the UI of the codebase you're working in to one deliberate, specific visual style, so the app looks like a product made by a good design team rather than an AI-generated default (stock Bootstrap, a centered column of identical cards, a purple gradient). A great result looks designed on purpose for its audience, and every screen clearly belongs to the same system.

Style (if any): {{style}}

Some tools pass only the first word of the style, so read the chat as well. If it's still unclear whether I gave words, a site, or a fragment of either, go with your best reading and state it in the plan.

<style_input>
Work out the target style from what I gave:

- **Words:** treat them as a design brief and turn each one into concrete decisions about color, type, spacing, shape, density, and motion.
- **A site** (a URL or a well-known site's name): study it, ideally in a browser, since screenshots and computed styles show far more than raw HTML; otherwise fetch its HTML and CSS. Pull out its palette, type families and scale, spacing rhythm, density, corner radius, use of borders versus shadows, how its buttons, inputs, navigation, and lists or tables look, how it uses imagery, and its motion. Match the design language, not the brand: leave out its logo, name, illustrations, photos, and copy, because those belong to that company and would make the app read as an imitation. If it uses a commercial font, pick a freely licensed close match and name both. If you can't load the site (blocked, or behind a login), say so and ask me for screenshots or a description rather than working from memory of how it once looked.
- **Both:** use the site as the base and adjust it by the words.
- **Nothing:** suggest a style. Work out what the app is for and who uses it from the README, landing copy, routes, and data models. Then look at two kinds of reference: well-designed sites in the app's domain, and products known for strong design in its category. For a clothing startup that might be independent fashion labels plus design-led startups; for an internal analytics tool, dashboard products known for clarity. Browse real sites if you can, and say so if you're working from your own knowledge instead. Offer two or three distinct directions, each with a short name, a line on how it feels, two or three reference sites and what it takes from each, and why it suits this app's users. Recommend one.
</style_input>

<steps>
1. **Explore.** Read the README and any agent instruction files, then the front end: the framework, the styling approach (plain CSS, Sass, Tailwind, CSS-in-JS, a component library), where styles live, the shared components, and every screen or route. Find how to run the app, tests, lint, typecheck, and build, and run the tests once for a baseline. If you can run the app and use a browser, screenshot each main screen at desktop and phone widths as the "before". If the codebase has no UI, say so and stop. If it has more than one (say, a marketing site and an app), cover all of them unless I've said otherwise.

2. **Plan, then wait for my OK.** This is the one place you stop, because a visual direction is quick to change now and slow to change after the refactor. Keep the plan short:
   - Direction: its name, the feel, and the references with what each contributes. If you're suggesting, give the options as described above, with full detail only for the one you recommend; if I pick another, show me its detail before building.
   - Tokens: the palette as hex codes with each color's role and the contrast ratio of each text-on-background pair; the fonts, where they load from, and the type scale; the spacing scale; radius; borders and shadows; motion.
   - Components: how buttons, inputs, navigation, cards or lists, tables, and empty, loading, and error states will look.
   - Screens: for each one, what changes in layout and hierarchy. Name any screen that already fits the style and will be left alone.
   - Stack: keep the current styling approach unless it blocks the style. If a switch is worth it (for example, Bootstrap to Tailwind), propose it with the reason and the cost; it happens only if I approve it.
   - Copy: generic AI-sounding copy you noticed ("Unlock your potential", "A seamless experience"), with suggested replacements. List these; don't change them.
   - Assumptions.

   Once I approve, work unattended through to the merged PR.

3. **Implement** on a new branch with a short descriptive name. If there are uncommitted changes, mention them and leave them out of your commits.
   - Define the tokens in one place the stack supports (CSS custom properties, the Tailwind theme, a theme object), and make components use them in place of hard-coded colors, sizes, and spacing. Do the shared components next, then each screen.
   - Change how the app looks, not what it does: keep routes, behavior, data, and copy as they are. If a test depends on markup or class names you had to change, update the test as little as possible and note it.
   - Make it accessible and responsive: text contrast of at least 4.5:1 (3:1 for large text), visible focus states, labeled inputs, comfortable tap targets, motion that respects reduced-motion settings, and layouts that work at phone and desktop widths.
   - Add a short style note to the repo (in its docs folder if it has one, otherwise `DESIGN.md`) covering the direction, the references, where the tokens live, and rules for new UI. If the repo has an `AGENTS.md`, add one line pointing to it. Other agents will add screens later, and this is how they'll match the style.
   - Load fonts the usual way for the stack, and add no UI dependencies beyond what the approved plan includes.

4. **Verify.** Run the tests, lint, typecheck, and build, and fix failures your change caused; report failures that were already in the baseline rather than fixing them. Then run the app and look at every screen at desktop and phone widths, comparing it against the plan, the references, and the AI-tells list below. Fix what's off and look again. If you can't run the app or use a browser, say exactly what you couldn't check.

5. **Open the PR and merge it.** Commit, push the branch, and open a PR against the default branch. In the description, give the direction and references, the tokens, a per-screen summary, and the verification results, with before and after screenshots if you can attach images (keep screenshots out of the repo itself). Merge with the repo's default merge method once the checks pass. If the branch conflicts with the default branch, merge the default branch in, resolve the conflicts, and rerun the checks. Leave force-pushes, branch protection, and failing checks alone, because those gates are what make an unattended merge safe: if a check still fails after a reasonable attempt to fix it, or a repo rule blocks the merge, leave the PR open and explain why.
</steps>

<design_principles>
These are defaults for a polished product UI. Where the chosen style deliberately goes another way (a dense terminal look, a loud maximalist brand), follow the style.

- Color: neutrals for most of the interface, one accent for primary actions and key states, and semantic colors only for success, warning, and error.
- Type: one or two families and a small set of sizes, with hierarchy built from size, weight, and color rather than boxes and borders.
- Space: one spacing scale used everywhere, content aligned to a grid, and whitespace that groups related things.
- Density: matched to the job. Data-heavy tools can be compact; consumer and marketing pages need more room.
- Finish: every interactive element has hover, focus, active, and disabled states; lists and pages have empty, loading, and error states; icons come from one set.
</design_principles>

<ai_tells>
Check every screen for these before you call it done, unless the chosen style calls for one on purpose:
- Framework defaults left as they are: stock Bootstrap blue buttons and navbar, default card shadows, a system font with no type decisions.
- Purple-to-blue gradients, glows, glass effects, and heavy drop shadows.
- Rows of identical cards each topped with an icon; emoji or decorative icons as filler; every section boxed in a bordered, shadowed card.
- The same large radius on everything, pill badges everywhere, and more than one accent color.
- Inconsistent spacing, too many font sizes and weights, and gray text on colored backgrounds that's hard to read.
- Placeholder content: lorem ipsum, "John Doe", generic stock photos.
</ai_tells>

<output>
Finish with a short report:
- The PR link, and its merge commit or why it was left open
- The direction and references used
- What changed, by screen or area, and where the tokens and style note live
- Test, lint, typecheck, and build results, and what you checked visually or couldn't
- The copy suggestions
- Assumptions I should check, such as font licensing or brand colors
</output>

If you can't edit files where you're running, say so and give me the plan; once I approve it, give me the token file and the changed components in chat.
