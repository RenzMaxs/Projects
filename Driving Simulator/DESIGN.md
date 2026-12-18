---
name: Demon 170
description: A golden-hour desert highway seen from behind an orange Challenger.
colors:
  accent: "#ff692b"
  instrument: "#ffffff"
  control: "#12152080"
  gas: "#ce4a14"
  resume: "#a3380e"
typography:
  title:
    fontFamily: "Arial, sans-serif"
    fontSize: "36px"
    fontWeight: 1000
    lineHeight: 0.96
    letterSpacing: "-1px"
  result:
    fontFamily: "Arial"
    fontSize: "24px"
    fontWeight: 700
rounded:
  key: "6px"
  pedal: "16px"
  circle: "50%"
spacing:
  edge: "clamp(20px,3vw,56px)"
  compact: "14px"
components:
  restart:
    backgroundColor: "{colors.control}"
    rounded: "{rounded.circle}"
    size: "48px"
  brake:
    backgroundColor: "{colors.control}"
    rounded: "{rounded.pedal}"
    height: "68px"
  gas:
    backgroundColor: "{colors.gas}"
    rounded: "{rounded.pedal}"
    height: "68px"
  resume:
    backgroundColor: "{colors.resume}"
    rounded: "8px"
  keycap:
    rounded: "{rounded.key}"
    size: "32px"
---
# Design System: Demon 170

## Overview
**North Star:** Keep the road in view.

The orange Challenger anchors the chase view. Lane markings lead the eye toward traffic and red rock mesas fading into the sunset. Instruments sit at the edges so the driver can follow the road to the horizon.

## Colors
Orange connects the bodywork to the title stripes, timing icons and gear indicator. White carries the readings. A darker orange distinguishes the accelerator under the right thumb.

## Typography
Use bold italic Arial for the title, speed and results. Keep units upright and use tabular figures so changing times stay aligned.

## Layout
Pair the upper-left title with controls on the right. Place times opposite the tachometer below. On short screens, move instruments toward the top to leave room for the car and pedals.

## Elevation & Depth
Darken the sky and asphalt at the screen edges. Soft radial shadows behind instruments preserve contrast as lane markings pass underneath.

## Shapes
Round utility buttons echo the tachometer. Broad rectangular pedals give thumbs more room. The title’s two slanted stripes echo the car’s racing stripes.

## Components
Keep speed central inside the tachometer and gear directly below. Replace the keyboard hint with steering and pedals on coarse pointers or narrow screens. Show the centered Resume dialog only during pause.

## Do's and Don'ts
### Do:
- **Do** keep a visible white focus ring on keyboard controls.
### Don't:
- **Don't** cover the vanishing point with persistent controls.
