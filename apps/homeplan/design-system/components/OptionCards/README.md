# OptionCards

A single choice shown as a grid of cards; the main way the planner asks “which one”.

**Source:** `OptionCards` in `fields.tsx`, a Radix `RadioGroup`.

Props: `legend`, `value`, `onChange`, `options` (`{value, label, sub?, price?}[]`), `minWidth` (default 150px, auto-fill grid), `large` (17px label).

- Card: `white`, 1.5px `line` border, `radius-tile`, 18px padding; hover border `line-strong`.
- Checked: border `ink` plus `shadow-selected` (ink ring and soft lift). Never colour the checked card with brand.
- `sub` in hint style, `price` 13px/600 in `brand` — the only coloured text on the card.
- Legend uses the question style with `space-3.5` below.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
