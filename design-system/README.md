# Homeplan

A calm, practical planner that shows Dutch homeowners what solar panels, a home battery, charging at home and a heat pump would save them — one question at a time, with the answer recalculated live beside it.

The app is light-only, so this system has a single theme.

## Content fundamentals

- **Dutch, informal “je”.** “Wat is je adres?”, “Hoe ziet je woning eruit?”. Never “u”.
- **Ask, don't instruct.** Step titles are the question the step answers; field labels are questions too (“Heb je al zonnepanelen?”).
- **Plain money words.** “Besparing per jaar”, “Netto investering”, “Terugverdientijd”. Amounts are euros with Dutch formatting (`€ 1.840`, `7,9 jaar`); format through `app/lib/format.ts`, never by hand.
- **Buttons say where they go.** “Verder naar zonnepanelen”, “Terug”, “Opnieuw beginnen”.
- **Hints explain where to find a value**, not why it's needed: “Staat op de WOZ-beschikking van je gemeente.”
- **Errors say what to type.** “Vul een bedrag van 0 of meer in.”
- No emoji, no exclamation marks, no green-washing superlatives.

## Visual foundations

**Colour.** Twelve base tokens: `ink`, `brand`, `brand-contrast`, `accent`, `accent-contrast`, `surface`, `line`, `muted`, `danger`, `notice`, `notice-line`, `notice-ink`. Every other colour (`ink-hover`, `panel*`, `muted-strong`, `surface-strong`, `line-soft`/`-mid`/`-strong`, `brand-soft`, `danger-soft`, `shadow*`) is **derived** from them in `app/app.css` with `color-mix()`; the values here are those mixes resolved.

- The page is `surface`; content sits on `white` panels and cards bordered in `line-soft`.
- `ink` does the heavy lifting: body text, the primary button, the current step pill and the **Live schatting** panel. It must stay dark.
- `brand` marks progress and structure: eyebrows, the progress bar, slider ranges, completed steps, focus rings, prices.
- `accent` is the signal, and lives **on ink only**: the yearly-savings number, plan bullets, the current-step ring, the house mark. Never use it as text on white.
- `notice*` are for inline Notes; `danger` only for validation.
- The EU energy-label colours (`label-a`…`label-g`) are the official scale and the one deliberate exception to the theme tokens.
- Never write raw hex in components — ESLint rejects `[#hex]` and `rgba(` in `.tsx`.

**Type.** Inter for text, Inter Tight for display (titles, figures, the brand name), both from Google Fonts. Display text is 600 with tight tracking (−0.02em to −0.025em); the only uppercase is the 12px eyebrow at +0.12em. Figures are always display style: a number is the answer, so it's set big.

**Shape.** Soft and rounded, scaled by importance: 12px swatches, 14px fields and notes, 16px tiles and option cards, 20px cards, 28px page panels; every button, pill, track and segmented control is fully round (`radius-full`).

**Depth.** Flat. Separation comes from fills (`surface` vs `white`) and 1–1.5px borders. Shadows appear only to mark a selection (`shadow-selected`, `shadow-segment`).

**Controls.** Borders are 1.5px `line`; hover moves to `line-strong` or `line-mid`; selected moves to `ink`. Focus is always a 2px `brand` outline at 2px offset. Targets are at least 44px (`size-target`); inputs and main buttons are 56px (`size-control`).

**Layout.** Two columns from 1024px: the form panel (2fr) on the left, the 3D house and the Live schatting panel (min 340px) on the right; one column below. Page gutters `clamp(16px, 4vw, 48px)`; form panel padding `clamp(24px, 4vw, 56px)`; `space-10` between field groups.

**The house.** A procedural Three.js house sits above the estimate and changes with each step. The home is a soft pastel, `#f3d79a`. It is a scene, not a token.

## Iconography

A small set of 24px line icons, stroke 2, round caps and joins, drawn in-house in `app/components/planner/icons.tsx` and coloured with `currentColor`. Default size 18px; 20px in Notes and the logo mark; 14–16px in step circles and steppers. Icons accompany a label — they are never the only content, except the stepper's −/+ which carry `aria-label`s. The copies under **Icons** are drawn in `ink` (`#15201a`) for display here. Don't add an icon library; add a path to `icons.tsx`.

## Contrast

Text pairs meet WCAG AA: `ink` on `surface` 15:1, `muted` on white 6:1, `brand` on white 8:1, `accent` on `ink` 13:1, `panel-muted` on `ink` 8.5:1. Known weak pair, kept from the source: `line-strong` on white is about 2.3:1; it is only a decorative edge (todo step circle, dashed “Weet ik niet”, hover border), never the only cue.

## Not synced

Built from the repository at `main@45d0556` (`app/app.css`, `app/components/planner/`).

- **Components are the real ones, bundled.** `components/bundle.js` is `app/components/planner` (fields, StepNav, EnergyLabelPicker, LiveEstimate, BrandLogo, icons) built with esbuild into one script on `window.Homeplan`, running on React 18 from jsDelivr (the app itself uses React 19). `components/bundle.css` is Tailwind compiled from `app/app.css`; it carries its own `--color-*` variables, so the components follow `app.css`, not edits to the tokens here. Not included: `AddressCheck` and `HouseFacts` (need the form and address-lookup contexts), the step screens, `HouseViewer` (Three.js).
- **Rebuilt by hand.** The bundle is not produced by a script in the repository; after changing a component, ask Claude to rebuild it.
- **Fonts are Google-hosted**, not files: Inter and Inter Tight load from Google Fonts.
- Derived colours are resolved from `color-mix(in oklab …)`; values may differ by ±1 in a channel from a browser's own rounding.
