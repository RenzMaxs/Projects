---
name: Film preview
description: Local playback and scene navigation for a seven-scene film.
colors:
  night: "#101419"
  lamp: "#ffc187"
  lamp-hover: "#ffdbb6"
  paper: "#fff6e9"
  time: "#b3bac2"
  current: "#292728"
  hover: "#252c34"
  focus: "#ffce9c"
  label: "#c1c7cc"
typography:
  title: {fontFamily: "UI, sans-serif", fontSize: "32px", fontWeight: 500, letterSpacing: "-0.03em"}
  title-mobile: {fontFamily: "UI, sans-serif", fontSize: "24px", fontWeight: 500, letterSpacing: "-0.03em"}
  body: {fontFamily: "UI, sans-serif", fontSize: "16px", fontWeight: 400}
  label: {fontFamily: "UI, sans-serif", fontSize: "14px", fontWeight: 400}
rounded:
  row: "8px"
  circle: "50%"
spacing:
  control: "12px"
  mobile: "16px"
  desktop: "32px"
components:
  play: {backgroundColor: "{colors.lamp}", textColor: "{colors.night}", rounded: "{rounded.circle}", size: "48px"}
  play-hover: {backgroundColor: "{colors.lamp-hover}"}
  seek: {height: "44px"}
  scene: {textColor: "{colors.paper}", rounded: "{rounded.row}", padding: "0 12px"}
  scene-hover: {backgroundColor: "{colors.hover}"}
  scene-current: {backgroundColor: "{colors.current}", textColor: "{colors.lamp}"}
  reduce: {textColor: "{colors.label}", typography: "{typography.label}"}
---
# Film preview

## Overview

**The last lit window**

A navy background lets the seven scenes hold the eye. A small pool of amber marks playback and the current scene.

- Unobstructed film frame
- Quiet controls
- Aligned timestamps

## Colors

Warm white carries scene names. Gray keeps the numbers and times secondary. Pale amber outlines keyboard focus.

## Typography

Use the local UI face for controls and tabular figures for numbers. Reserve Ink and Serif for the film.

## Layout

Center the portrait or landscape canvas beside a panel up to 376px wide. At 760px and below, stack the canvas above the controls with a 24px gap. The panel and landscape frame can expand to 480px.

## Elevation & Depth

Keep the panel flat. Thin rules frame the scene list. A warmer background distinguishes the current row.

## Shapes

Use a circle for playback and softly rounded rows for scene jumps. Keep the frame square at the corners.

## Components

- **Playback** pairs a play or pause icon with a slider and elapsed time. Space toggles playback when the page body has focus.
- **Scene jumps** use full-width buttons at least 52px tall. Align start times to the right and mark the current button with `aria-current`.
- **Reduce motion** starts with the system preference. Keep the checkbox below the list.
- **Audio errors** replace the status line with recovery steps and dim disabled playback controls.

## Do's and Don'ts

### Do

- **Do** keep the scene jumps available on mobile.
- **Do** honor reduced motion in both the film preview and controls.

### Don't

- **Don't** cover the canvas with playback controls.
