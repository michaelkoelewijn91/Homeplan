# EnergyLabelPicker

Picks the home's EU energy label, A to G, or “Weet ik niet”.

**Source:** `EnergyLabelPicker.tsx` (Radix `RadioGroup`).

- Swatches 52px, `radius-swatch`, Inter Tight 20px/700 letter, colours `label-a`…`label-g`. These are the official EU scale and the one deliberate exception to the theme tokens: never recolour them.
- Letter is white on A and G, `ink` on the rest.
- Checked: 3px `ink` outline at 3px offset. Hover lifts 2px.
- “Weet ik niet”: dashed `line-strong` border, `muted-strong` text; solid `ink` border on `white` when checked.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
