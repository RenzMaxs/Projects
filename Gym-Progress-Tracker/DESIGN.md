---
name: Liftrook
description: A graphite workout log with orange training marks and tabular figures.
colors:
  bg: "#101113"
  panel: "#191a1d"
  raised: "#25262a"
  line: "#2c2d31"
  ink: "#f8f8f9"
  muted: "#aaabb4"
  orange: "#ff712f"
  accent: "#ff712f"
  primary-ink: "#160e09"
  orange-hover: "#ff864b"
  light-bg: "#f8f8f8"
  light-panel: "#ffffff"
  light-raised: "#eeeef0"
  light-line: "#dddfe2"
  light-ink: "#151619"
  light-muted: "#5f626a"
  light-accent: "#b64000"
typography:
  display:
    fontFamily: "Figtree, sans-serif"
    fontSize: "3.125rem"
    fontWeight: 630
    lineHeight: 1.18
    letterSpacing: "-.04em"
  headline:
    fontFamily: "Figtree, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 640
    lineHeight: 1.18
    letterSpacing: "-.03em"
  title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 640
    lineHeight: 1.18
    letterSpacing: "-.03em"
  routine:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 640
    lineHeight: 1.18
    letterSpacing: "-.02em"
  body:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Figtree, sans-serif"
    fontSize: ".91rem"
    fontWeight: 500
    lineHeight: 1.45
  primary:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1rem"
    fontWeight: 680
    lineHeight: 1.45
rounded:
  check: "8px"
  control: "10px"
  panel: "16px"
  feature: "20px"
  circle: "50%"
spacing:
  icon-gap: "8px"
  row-gap: "12px"
  field-gap: "16px"
  panel-inset: "24px"
  column-gap: "36px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.primary-ink}"
    typography: "{typography.primary}"
    rounded: "{rounded.control}"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.orange-hover}"
  button-text:
    textColor: "{colors.accent}"
    rounded: "{rounded.control}"
    padding: "0 4px"
  button-outline:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
  button-icon:
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    width: "44px"
    padding: "0"
  input:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
  navigation:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.muted}"
    height: "80px"
  routine:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "0 12px 0 0"
  week-day:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "40px"
  set-check:
    width: "44px"
    padding: "0"
  dialog:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.feature}"
    padding: "{spacing.panel-inset}"
---
# Design System: Liftrook

## Overview

**Creative North Star: "The Training Log"**

A lifter can glance at a row between sets and find the exercise, the previous weight and the next open field. The numbers hold their position as time passes and the record changes. Orange marks show what the lifter has completed.

The monochrome barbell photograph gives the workout screen its texture. Smaller muscle maps carry that contrast into routine rows, where orange identifies the muscles in use. Plain graphite surfaces behind the figures keep the log easy to scan.

**Key Characteristics**

- Orange checks for completed sets and training days
- Tabular numerals in aligned fields and summaries
- Monochrome equipment and compact anatomy illustrations
- Rounded graphite panels separated by fine borders

## Colors

Graphite has three levels, with bright orange for solid marks and an adaptive accent for text and fine strokes.

### Primary

- **Training orange** stays bright in both themes on the brand, primary buttons, completed checks and desktop navigation underline. Use dark lettering on the solid button. Hover lightens the fill.
- **Accent** follows the theme. Use it for the current destination, links, focus outlines, inline errors and plotted values. Light mode uses burnt orange for these details.

### Neutral

- **Background, panel and raised** separate the page, grouped records and inset controls. Light mode uses pale gray, white and light gray in that order.
- **Ink and muted** distinguish the value from its caption. Keep the selected weight prominent and its unit close by.

**The Training Day Rule.** Ring today and fill a logged day with a check. When both apply, keep the weekday label accented and show the check.

## Typography

Figtree is the local variable face throughout, with a sans-serif fallback. Use tabular numerals for time, weight, repetitions and summary figures. The scale follows content roles.

- **Display** leads the photographic panel. It steps down to 2.5rem, 2rem and finally 1.7rem as space narrows.
- **Headline and title** distinguish the current view from its sections. On phones the headline is 1.7rem and the section title is 1.3rem.
- **Routine names** use tighter tracking than body text. Let long names wrap above the muted exercise count.
- **Body and label** share a 1.45 line height. Keep typed values at 1rem and labels just above the fields.

## Layout

Center the app within 1120px with 48px side gutters on wide screens. Views with a page heading cap at 856px. The workout screen pairs routines and the weekly summary in a 1.45fr to 1fr grid with a 385px minimum for the summary. Align their headings above the panels.

- At 1100px and below, use 28px gutters and 24px between columns. Hide the secondary muscle list and desktop navigation icons.
- At 920px and below, use 20px gutters and gaps. Move navigation to the bottom safe area, restore its icons and keep the summary at least 336px wide.
- At 740px and below, stack the panels with 16px gutters. Move the elapsed time below the name and date fields. Keep set number, weight, reps, check and removal in one row.
- At 370px and below, stack the name and date. Remove the gaps between set cells and shrink day circles to 30px.

## Elevation & Depth

Use surface tone and 1px borders for depth. The photo has a faint inset edge. Today's ring also sits inside its circle. A translucent black backdrop isolates an open dialog. A notice reverses ink and background above the bottom edge.

Routine and history rows rise 2px on hover. Buttons contract to 97.5% on press. Respect reduced motion for these transforms, the check stroke, dialog reveal and view transitions.

## Shapes

Use the smallest radius for the check square, the control radius for buttons, fields and muscle crops, and the panel radius for grouped records. The photo and dialogs have the broadest corners. On phones the photo shares the panel radius. Play controls, day markers and plot points are circular.

## Components

### Actions

Use a solid button for starting, resuming, finishing or saving. Allow at least 48px of height, rising to 52px over the desktop photograph. Outline the full-width Add exercise control. Pair lighter text actions with small line icons. Give utility icons a 44px target and a descriptive accessible name. On hover, outline and icon buttons gain a raised fill, and text actions switch to ink. Disabled buttons fade to 45% opacity.

### Navigation

Use an 80px desktop bar. Mark the current page with accent text and a 3px orange underline. Bottom navigation uses 56px buttons, an icon above each label and accent color for the current page. Keep the header tools available when the destinations move.

### Routines

Make the image, name, exercise count and play symbol one launch button. Reserve the trailing ellipsis for editing. Use a 76px muscle crop on desktop, reducing to 60px on smaller screens. Custom routines use a dumbbell on a raised tile. Hover highlights the row border and fills the play circle when the pointer is over the launch button.

### Week and charts

Space seven weekday markers evenly above a divider. Align each total to the right of its label. Plot progress against five dashed grid lines with an accent stroke and selectable points. Show the selected date, value and unit together above the plot.

### Set entry and dialogs

Center numeric fields in each set row. Keep the 28px check square inside a 44px control. Completing a set draws a dark tick on orange and changes the values to accent text. Use a 2px accent outline with a 3px offset for keyboard focus on controls. Search puts the outline around the whole field.

Constrain dialogs to 460px wide and 88dvh tall. Keep labels above inputs, errors adjacent to the form and the submit action full width. Reduce dialog padding from 24px to 20px on phones.

## Do's and Don'ts

### Do:

- **Do** keep numeric inputs at 1rem and align weight and reps across sets.
- **Do** give the weekly strip seven evenly spaced positions, including days without workouts.
- **Do** keep the routine launch and edit actions independently focusable.

### Don't:

- **Don't** use the bright button fill for small accent text on white.
- **Don't** replace a completed day's check with a color change alone.
- **Don't** animate the check stroke or page entrance when reduced motion is requested.
