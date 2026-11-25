# BrandLogo

The header: the house mark, the tool name, and step progress.

**Source:** `BrandLogo.tsx` and the header in `app/routes/home.tsx`.

Props: `brand` (`{name, showName}`).

- Mark: a 36px `ink` tile, `radius-logo`, with the house glyph in `accent` (20px), `space-3` before the name.
- Name: `brand-name` style (Inter Tight 19px/600).
- Progress: “Stap n van m” 14px `muted-strong`, 160 × 6px `line` track with a `brand` fill.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
