# TextInput

A labelled text field with hint or error underneath; `MoneyInput` is the same with a “€” prefix.

**Source:** `TextInput` / `MoneyInput` in `fields.tsx` (Radix `Label`), wired to react-hook-form.

Props: native input props plus `label`, `hint`, `error`, `prefix`, `labelClassName`.

- Box: `size-control` (56px), `white`, 1.5px `line` border, `radius-field`; border `ink` while focused, `danger` with an error.
- Text 17px/500 `ink`; placeholder 400 `muted`; prefix 15px/500 `muted`.
- Error replaces the hint: 13px/500 `danger`, linked with `aria-describedby`. Errors say what to type, not what went wrong.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
