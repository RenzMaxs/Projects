---
name: Amihan
description: A dark maritime atlas for Philippine weather.
colors:
  accent: "#75d9fb"
  selected-pin: "#7ce0ff"
  pin-ink: "#092137"
  temperature: "#ffbe58"
  precipitation: "#67caff"
  current: "#56d8a8"
  delayed: "#fdb562"
  page: "#0b1018"
  panel: "#141c28"
  raised: "#1e2939"
  line: "#293343"
  ink: "#f4f7fc"
  sub: "#b6c2d2"
  muted: "#9caec3"
  search: "#151d29"
  tabs-bar-bg: "#0c131e"
  tabs-pill-bg: "#293a4e"
  map-control: "#0d192bee"
  active-mode: "#324760"
  pin: "#101f31f5"
  white: "#ffffff"
typography:
  temperature:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "clamp(78px, 6.8vw, 108px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.04em"
  city:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  metric:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 500
    lineHeight: 1.15
  title:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  forecast:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: 1.4
  body:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  navigation:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
  action:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
  pin:
    fontFamily: "Host, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.1
rounded:
  mode: "8px"
  control: "12px"
  compact-panel: "16px"
  panel: "20px"
  switch: "48px"
spacing:
  tight: "4px"
  icon: "8px"
  inset: "12px"
  compact: "16px"
  gutter: "20px"
  section: "24px"
components:
  navigation:
    textColor: "{colors.muted}"
    typography: "{typography.navigation}"
  navigation-current:
    textColor: "{colors.accent}"
  search:
    backgroundColor: "{colors.search}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
    typography: "{typography.label}"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "20px 28px 8px"
  time-range:
    backgroundColor: "{colors.tabs-bar-bg}"
    rounded: "{rounded.switch}"
    padding: "3px"
    textColor: "{colors.muted}"
    typography: "{typography.action}"
  time-range-selected:
    backgroundColor: "{colors.tabs-pill-bg}"
    textColor: "{colors.white}"
  detail-action:
    textColor: "{colors.accent}"
    height: "44px"
    typography: "{typography.action}"
  map-mode:
    backgroundColor: "{colors.map-control}"
    rounded: "{rounded.control}"
    padding: "{spacing.tight}"
    textColor: "{colors.sub}"
  map-mode-selected:
    backgroundColor: "{colors.active-mode}"
    rounded: "{rounded.mode}"
    textColor: "{colors.white}"
  map-button:
    backgroundColor: "{colors.map-control}"
    rounded: "{rounded.control}"
    size: "46px"
  city-pin:
    backgroundColor: "{colors.pin}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "51px"
    typography: "{typography.pin}"
  city-pin-selected:
    backgroundColor: "{colors.selected-pin}"
    textColor: "{colors.pin-ink}"
---
# Design System: Amihan

## Overview

**Creative North Star: "Maritime Atlas"**

The Philippine islands are the visual anchor. Sea-green relief stands out against deep blue water. Short city labels sit beside their geographic points so a reader can compare temperatures without losing the coastline.

The Mayon illustration frames the current reading. A dark wash on the left and along the base keeps the place, temperature and four measurements legible. The adjacent chart uses fine guides and a single warm curve to make the next change easy to spot.

**Key Characteristics:**

- A shared relief texture across flat and elevated maps
- Tabular readings with smaller units
- Aligned columns for time, weather, temperature and rain
- Cyan selection cues on midnight surfaces

## Colors

The atlas carries most of the color. Surrounding surfaces use a narrow range of cool blues.

### Primary

- **Sky blue** (#75d9fb) marks current navigation, keyboard focus, detail links and rain percentages.
- **Selected city** (#7ce0ff) pairs with deep blue ink (#092137) so the active label remains distinct over land and sea.

### Secondary

- **Sunlight** (#ffbe58) traces the temperature curve. **Rain blue** (#67caff) fills the historical precipitation bars.
- **Fresh mint** (#56d8a8) and **late amber** (#fdb562) accompany the update time. The status message explains delays.

### Neutral

- **Midnight** (#0b1018) surrounds the **slate panel** (#141c28). A fine rule (#293343) divides rows. Highlighted search results use raised slate (#1e2939).
- **Primary ink** (#f4f7fc) carries readings. Secondary copy (#b6c2d2) and muted labels (#9caec3) step back from the numbers.

**The Shared Axis Rule.** Center each temperature point over its rain probability and under the matching time and symbol. The values must remain readable without the curve.

## Typography

The local Host variable font covers the whole interface, with Arial and sans-serif fallbacks. Tabular figures keep the columns steady as values change.

### Hierarchy

- **Temperature** uses medium weight and tight tracking. Its Celsius unit is half the size at regular weight. The phone display settles at 68px.
- **City** leads the location line. The province follows at regular weight on the same baseline.
- **Metrics and titles** distinguish a quantity from a section name. The 24px readings carry smaller units, while panel headings use a slightly heavier 22px face.
- **Forecast, body and labels** step down from 18px readings to 16px prose and 14px captions. A pin pairs a 13px place name with a 16px semibold value.

## Layout

The desktop wrapper spans 94% up to 1560px. Below the 80px header, a 24px gap leads into two columns in a 1.13 to 1 ratio. The map matches the combined height of the conditions and analysis panels. Both grid gaps are 20px.

At 1170px the gaps narrow to 16px. At 1000px the header loses its navigation icons. At 900px the panels stack, the navigation moves to its own row and the map takes 720px of height. At 560px search gets a full row, the outer margins become 14px and the map takes 560px. At 380px the margins shrink to 10px.

The forecast uses eight equally spaced samples. It switches to six when the panel itself is narrower than 490px. The full hourly table remains accessible through the detail action.

## Elevation & Depth

A one-pixel border separates the analysis panel from the page. Shadows identify elements that float over data. In 3D, elevation changes the light on the land while the water keeps its original brightness.

### Shadow Vocabulary

- Search results use `0 16px 44px #0006` over the dashboard.
- Map controls use `0 2px 12px #00000040`. City labels use `0 3px 10px #00000044`.
- The selected geographic point gains a halo of `0 0 0 4px #6ad6ff66`.

## Shapes

Clipped 20px corners frame the three main surfaces, narrowing to 16px on phones. The expanded atlas fills the screen with square corners. Search, map controls and city labels share a 12px radius. The time switch has a fully rounded track with a 3px inset.

## Components

**Navigation and search.** A 3px underline and cyan text identify the current section and appear on hover. Focusing search changes its border to cyan. The result list highlights the hovered or keyboard-selected row and offers a province search when no city matches.

**Conditions.** Keep the location and Philippine time together above the temperature. Place the condition symbol beside its text. A translucent rule separates the reading from four equal metric columns on desktop.

**Analysis panel.** The heading and range switch share a row. The selected range has white text on a slate fill. Touch layouts increase its height from 30px to 44px. The chart, history, alert rows or accuracy table occupy the region below. Detail actions turn white and shift 2px on hover.

**Atlas.** Place the layer selector at upper left, the view switch and expansion button at upper right, and zoom and reset at lower right. Keep attribution visible at lower left. Use 2D initially. The 3D view uses an orthographic camera and leaves the labels upright.

**City labels.** Place the selected city first, then fit nearby labels around controls and other markers. Hover raises the label 2px and applies the selected colors. Only the selected point gets the halo.

**Feedback.** Keyboard focus uses a 3px cyan outline with a 3px offset on buttons and links. Disabled buttons use 45% opacity. The reading and chart enter over 320ms. Reduced motion skips the entrance and removes CSS transitions.

## Do's and Don'ts

### Do:

- **Do** pair each status dot with a timestamp in Philippine time.
- **Do** keep the geographic point attached to its city when moving a label to clear another marker.
- **Do** keep the selected range visible when switching between English and Filipino.

### Don't:

- **Don't** let the temperature curve overshoot the readings at either end of a segment.
- **Don't** use the Mayon landscape as a substitute for the current condition symbol and text.
- **Don't** obscure the map credits with city labels or zoom controls.
