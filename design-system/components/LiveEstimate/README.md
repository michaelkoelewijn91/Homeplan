# LiveEstimate

The dark side panel that recalculates the plan on every change — Homeplan's signature surface.

**Source:** `LiveEstimate.tsx`.

Props: `plan` (the calculated `HomePlan`).

- `ink` fill, `radius-panel`, `space-8` padding, `space-7` between sections; text `surface`, captions `panel-muted`.
- Hero: yearly savings in `hero-number` style, `accent`; the only place the accent is used at size.
- Bars: “now” in `panel-bar`, “after” in `accent` on an `ink-hover` track, 12px tall.
- Tiles: 2 × 2 on `panel` with 1px `panel-line` gutters.
- Measures: rows ruled in `panel-line`, accent bullets, savings in `accent`, negatives in `danger-soft`.
- Relies on `ink` being dark: the accent and white text sit on it.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
