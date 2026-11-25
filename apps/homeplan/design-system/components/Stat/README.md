# Stat

A labelled figure on a `surface` tile.

**Source:** `Stat` in `fields.tsx`; the same tile shape is used by `HouseFacts.tsx`.

Props: `label`, `value` (pre-formatted string; use `app/lib/format.ts`).

- `surface` fill, `radius-tile`, 18px × 20px padding, in a 12px-gap grid.
- Label 13px/500 `muted-strong`; value `stat` style (Inter Tight 24px/600).

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
