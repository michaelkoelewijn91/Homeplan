# Segmented

A two-option yes/no toggle.

**Source:** `Segmented` in `fields.tsx` (Radix `RadioGroup`, horizontal).

Props: `label`, `value` (boolean), `onChange`, `yesLabel`, `noLabel`.

- Track `surface-strong`, `radius-full`, `space-1` padding and gap.
- Segments 44px (`size-target`), 22px side padding, 14px/500 `muted-strong`; checked: `white`, `ink`, `shadow-segment`.
- Only for binary questions; three or more choices are OptionCards.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
