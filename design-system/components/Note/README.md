# Note

An inline info or warning message inside a step.

**Source:** `Note` in `fields.tsx`.

Props: `kind` (`"info"` | `"warning"`), `children`.

- `notice` fill, 1px `notice-line` border, `radius-field`, 14px/1.5 `notice-ink` text, 20px icon.
- Both kinds share the same colours; only the icon differs. Validation errors are not Notes — they sit under the field in `danger`.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
