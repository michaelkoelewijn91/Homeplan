# Button

Pill buttons for moving through the planner: one ink primary per step footer, an outlined secondary for going back or looking up an address.

**Source:** the step footer in `app/routes/home.tsx` and the “Zoek woning” button in `AddressCheck.tsx` (inline Tailwind, not a shared component).

- **Primary** — `ink` fill, white text, `ink-hover` on hover, `size-control` (56px) tall, `space-7` side padding, `radius-full`. Label names the next step: “Verder naar {step}”, last step “Opnieuw beginnen”, chevron-right after the label.
- **Disabled** — 40% opacity while the step's fields are invalid; no hover change.
- **Secondary** — transparent with a 1.5px `line-mid` border that turns `ink` on hover. Chevron-left before “Terug”.
- Focus: 2px `brand` outline, 2px offset — every control in the app uses this ring.
- 15px/600 label (question style). Never put two primaries side by side.

_Live preview: the markup from `app/routes/home.tsx` with the app's own Tailwind classes (there is no shared Button component)._
