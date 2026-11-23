# StepHeading

Opens every step: brand eyebrow, display title, optional lede.

**Source:** `StepHeading` in `app/components/planner/fields.tsx`.

Props: `eyebrow` (string), `title` (node), `children` (lede, optional).

- Eyebrow: `eyebrow` style in `brand`, uppercase, 0.12em tracking.
- Title: `step-title` (Inter Tight 600, 40px from 640px, 30px below; leading 1.08, −0.025em). Phrase it as the question the step answers.
- Lede: `lede` in `muted-strong`, max 56ch. One or two sentences, “je”-form.

_Live preview: the real component from `app/components/planner`, bundled as `window.Homeplan`._
