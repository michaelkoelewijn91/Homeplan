# RangeField

A slider with its live value written large beside the label.

**Source:** `RangeField` in `fields.tsx` (Radix `Slider`).

Props: `label`, `value`, `onChange`, `min`, `max`, `step`, `display` (formatted value), `unit`, `scale` (`[low, high]` captions), `large` (40px value).

- Value: `value` style (Inter Tight 28px/600), unit 14px/500 `muted`.
- Track 6px `line`, range `brand`; thumb 24px `white` with a 2px `brand` border and a 4px `brand` 25% focus ring.
- Scale captions in hint style at both ends.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
