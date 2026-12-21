`GATE: OPEN 29 (rounds used up)`

# Liftrook release checks

[Live app](https://liftrook.liftrook.workers.dev) · [Cloudflare limits and deployment instructions](README.md)

## Functional checks

- Four model tests passed, covering week boundaries, unit conversion, routine catalog consistency, record ties, edits and deletion.
- Local Wrangler and D1 passed the Chromium phone and WebKit desktop test in `browser_check.py`. It covered login, starting Push, entering multiple sets, timing rest, recovering a draft after an offline reload, completing the session, syncing it to the PC, searching, editing, viewing the updated record on the phone, changing units and theme, logging measurements, creating an exercise and routine, and exporting JSON.
- On the deployed origin, two isolated browser contexts signed in. Mobile Chromium saved a bench press session offline. Desktop WebKit received it after reconnect, changed the top weight from 65 kg to 70 kg and the phone chart and record reflected the edit. Deleting the temporary workout propagated to both. Sign-out worked. No browser console or page errors were observed. An unsigned sync request returned no private data.
- The last release changed image sizes and cache installation. Both engines then loaded the updated site, charted two training dates, reloaded offline and displayed 75 kg and 80 kg when the respective points were selected. Chromium returned an empty installability error list. A fresh authenticated read confirmed no active test records.
- The live site-check run used 1440, 1024, 820, 768, 390 and 320 px in Chromium and WebKit with additional reduced-motion runs at 1440 px. All 14 runs passed the error, request and overflow checks. The first Chromium desktop run took 10.26 seconds to report ready. All other runs reported 0.67 to 2.86 seconds. Six subsequent fresh Chromium contexts recorded first contentful paint between 392 and 1,744 ms on the deployed URL. Timing depends on the test machine and connection.
- The final local performance check reported zero failures and zero warnings. Median first contentful paint was 220 ms at 1440 px and 64 ms at 390 px. Median largest contentful paint was 536 ms and 200 ms. One desktop run exceeded seven seconds. The image size checks passed after optimizing the barbell and splitting the routine artwork.
- Physical devices, Windows, the native Safari and Chrome install menus, a locked phone, sustained poor reception, extended storage pressure and quota exhaustion were not tested.

## Design review

Impeccable's first-viewport checks passed on desktop and mobile. Its reviewer returned **ship** for that scope. The product uses a graphite background with a single orange accent for the active controls and training marks. The white theme is optional. Figtree and tabular figures keep labels and weights aligned. The opening action sits on a generated barbell photograph. Muscle maps identify saved starter routines. GSAP animates view changes and the chart, and the transitions.dev checkmark marks completed sets. Reduced motion disables these transitions.

The screen uses plain lifting terms, short action labels and real local dates. No historical workouts, testimonials or customer data were preloaded. Push, Pull and Legs are editable starter templates. Liftrook was a working name with no matches in the initial search. The image prompts are in the local WebP sidecars. No additional client assets or placeholder contact forms are needed.

The design-taste-frontend software marketing layout suggested a collage, olive palette and Gabarito with Figtree. The approved dark workout screen takes precedence. A full-screen introduction, promotional effects, long scrolling sections and a closing sales action would move one-tap workouts out of reach. The dashboard therefore keeps the weekly view beside the routines on desktop. The marketing checker still reports 29 open findings and 7 warnings. No findings were waived. The separate copy lint reported no failures or warnings.

## Open design-taste findings

| Rule | Widths in pixels | Finding |
| --- | --- | --- |
| hero-fill | 1440, 390 | the next section shows on the first screen: it starts at 417px on a 900px screen (the hero ends at 385px) |
| flush | 1440 | its last line sits 1px above the lower edge of section:nth-of-type(1), where the ground changes to section#week |
| flush | 1440 | its first line sits 7px under the top edge of section#week, where the ground changes |
| cta | 1440, 390 | the last section before the footer ends with no button |
| copy-headings | 1440 | "My routines" names no product, part, place or section (2 headings like it, at most one brand line per page) (and 1 more like it: "This week") |
| hero-enter | 1440 | the hero does not enter on load: no head line setting html.m-enter (motion.md, The hero's entrance) |
| moment-none | 1440 | a software page (--type) deals no moment: every kind carries one, two on a long page (moments.md) |
| hero-screen | 1440 | the hero ends at 385px on a 900px screen, 515px above the fold: it ends at the fold, 1px either way (SR-1) |
| hero-screen | 1440 | 483px of the next section shows on the first screen (from 417px on a 900px screen): nothing below the hero shows at load (SR-1) |
| section-height | 1440 | the section is 405px tall (0.5 screens), 495px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2) |
| one-section | 1440 | the screen at scroll 0px (stride 0) shows 268px of section 1 and the heading of section 1 whole and the content of 2 sections, over 24px each beside section 2: a screen shows one section (another may peek 8px, 24px WARN) (SR-4) |
| one-heading | 1440 | the section holds 2 h2 headings: one per section, first in its .wrap (SR-5) |
| container-edges | 1440 | the nav's content runs 160px from the left and 160px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6) |
| container-edges | 1440 | the content of section 2 runs 160px from the left and 150px from the right (read from its outermost blocks: no .wrap): 160 and 150px are not one margin, the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6) |
| container-edges | 1440 | a <a> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6) |
| container-edges | 1440 | the h2 starts 678px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6) |
| container-edges | 1440 | 2 text blocks start on a left line at x 208, 48px from the container's left: text starts on the container's left, or on one split line (x 641, 737, 833) (also "Saturday, December 19, 2026") (and 1 more like it: "Today’s workout") (SR-6) |
| container-edges | 1440 | a box over half the container wide runs 160-802px, not on the container's lines at 160-1290px (SR-6) |
| container-edges | 1440 | a box over half the container wide runs 160-802px, not on the container's lines at 160-1290px (and 1 more like it: "Legs 6 exercises · Quads") (SR-6) |
| flush | 390 | its last line sits 0px above the lower edge of section:nth-of-type(1), where the ground changes to section#week |
| no-visual | 390 | no picture, effect or mock in this section, a feature section needs a visual |
| text-only | 390 | the closing section is only text: no picture, icon, mock or effect in it |
| edge-left | 1440, 390 | starts at x 208, the lines are 160 and the column starts |
| edge-left | 1440, 390 | starts at x 208, the lines are 160 and the column starts |
| edge-left | 1440 | starts at x 837.5, the lines are 160 and the column starts |
| edge-left | 1440 | starts at x 837.5, the lines are 160 and the column starts |
| lines | 1440 | headings and leads start on 3 lines (x 208, 160, 837.5), the page has 160 and one split line |
| screen-short | 1440, 390 | 268px tall, one screen under the nav is 900px |
| hero-fold | 1440, 390 | starts at y 117, not under the nav |
