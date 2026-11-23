# StepNav

The row of step pills under the header; done and reached steps are clickable.

**Source:** `StepNav.tsx`.

Props: `steps`, `current`, `maxReached`, `onSelect`.

- Pill 44px, `radius-full`, 14px/500, 28px number circle with a 1.5px border.
- Current: `ink` fill, white label, `accent` ring and number.
- Done: `ink` label, `brand` filled circle with a `brand-contrast` check.
- Todo: `muted` label, `line-strong` circle; disabled past `maxReached`.
- Hover (not current): `surface-strong`. Scrolls horizontally on small screens.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
