# Home scan (flow, calculation, packages)

The planner is a home scan: it starts from the home, scores it per building part, proposes an improvement package and ends with next steps. Solar, battery, heat pump and charger are measures inside a package, not steps of their own.

The product principle is inspired by the SmartTwin quickscan (reference: `https://quickscan-waddinxveen.smarttwin.nl/quickscan/`, test address 2742CG 16). Keep our own branding, copy, images, calculation and 3D house. Never copy SmartTwin's text, images or amounts; its results are only a plausibility check.

## Flow

Steps are `allSteps` in `app/forms/home-plan.ts`. Their index is fixed and drives the 3D camera. Components live in `app/components/planner/steps/`.

| # | Id | Component | What it does |
| --- | --- | --- | --- |
| 0 | `address` | `AddressStep` | Postcode + number. A found home fills the form and moves on automatically. If it isn't found, the user can continue manually |
| 1 | `confirm` | `ConfirmStep` | "Is dit je woning?". Fields are editable on request, and open right away without a found home (also in the static export) |
| 2 | `household` | `HouseholdStep` | Residents, optional real usage, tariffs |
| 3 | `score` | `ScoreStep` | Status per building part and installation, edited in a `DetailDialog`; shows the current situation |
| 4 | `package` | `PackageStep` | Recommended or other package, required and optional measures, costs, subsidy, now/later comparison. Energy measure settings are in `MeasureSettings` |
| 5 | `actions` | `ActionsStep` | Energy desk, municipal schemes, loan, print/PDF via the browser, quick tips, start over |

Out of scope so far: accounts, saving a scan, a server-generated report, a feedback form and real heat network data.

`LiveEstimate` is hidden on steps 0–2, shows the current home on `score` and the plan from `package` on. The 3D house shows today's situation until `package`, then follows the ticked measures (`houseInput` in `app/routes/home.tsx`).

## Where the model lives

| File | Role |
| --- | --- |
| `app/forms/building.ts` | Levels and labels, assumptions per build period, surface areas, measure catalogue, `measureOrder`, `measureApplies()`, packages and `recommendedPackage()` |
| `app/forms/home-plan.ts` | Form schema, steps and `createPlanModel()`: `buildingFor()`, `selectionFor()`, `calculatePlan()` |
| `app/config/calculation.ts` | Every number (`defaultCalc`), overridable per tenant via `calc` |
| `app/tenants/schema.ts`, `default.ts` | Tenant `packages` and their validation |

## Input rules

- Building fields, `packageId` and `selectedMeasures` are `null` while the user hasn't answered. `null` means "use our assumption" (or the recommended package and its required measures), so assumptions keep following year and label.
- A new address found by `AddressCheck` resets all scan answers and the package.
- Without a registered label, `label` becomes `"unknown"` and is estimated from the build year. Never leave the form's starting label on a found home.
- The ticks in `selectedMeasures` decide what is in the plan. `solarOn`, `battery`, `hp`, `ev` and friends are only that measure's settings. Use `plan.effectiveInput` for what is really in the plan and `plan.input` for the raw form values.
- A battery needs existing panels or solar in the plan.

## Calculation

1. **Heat demand**: transmission per building part (area / Rc, or area × U for glass) plus ventilation. Floors count for `floorLossFactor` because a crawl space is warmer than outside.
2. **Calibration**: the assumed home uses exactly the gas that belongs to its label (`estimateUsage`). A better answer on the score step then lowers usage. Real gas usage from the bill scales the result.
3. **Stacking**: measures switch on one by one in `measureOrder` (insulation → installations → charger → heat pump → solar → battery), so per-measure savings add up to the total. Keep that invariant; a test guards it.
4. **Label after**: the current label's gas intensity scaled by the change in building energy.

The gas standing charge only disappears when no gas is left, so a full heat pump needs electric cooking to save it.

## ISDE rules (RVO, 2026)

Rates and limits are in `calc.measures` and `calc.heatPump`.

- Insulation doubles with two or more insulation measures, or insulation plus a heat pump. Ventilation does not trigger it.
- Limits in m²: facade 10–170, floor 20–130, roof 20–200 (flat and pitched together), glass 3–45.
- Ventilation gets a fixed € 400, only together with at least one insulation measure.
- Not modelled: the biobased bonus, the € 400 for electric cooking (needs the gas meter removed, in practice with a heat network), and exact heat pump amounts per product (we use a typical hybrid of 4 kW and full heat pump of 8 kW).

## Sources and status (checked November 2026)

| Values | Status | Source |
| --- | --- | --- |
| ISDE insulation, glass, ventilation | Official | [RVO isolatie](https://www.rvo.nl/subsidies-financiering/isde/woningeigenaren/isolatiemaatregelen), [RVO ventilatie](https://www.rvo.nl/subsidies-financiering/isde/woningeigenaren/ventilatie) |
| ISDE heat pump | Typical example | [RVO wijzigingen 2026](https://www.rvo.nl/subsidies-financiering/isde/isde-wat-wijzigt-er-2026), Milieu Centraal |
| Cavity wall, floor, pitched roof, glass | Derived from a corner house | Milieu Centraal: [spouwmuur](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/spouwmuurisolatie/), [vloer](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/vloerisolatie/), [dak](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/dakisolatie/), [glas](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/dubbelglas-hr-glas-tripleglas/) |
| Heat pumps, induction, shower heat recovery, gas standing charge | Published averages | Milieu Centraal: [hybride](https://www.milieucentraal.nl/energie-besparen/duurzaam-verwarmen-en-koelen/hybride-warmtepomp/), [volledig](https://www.milieucentraal.nl/energie-besparen/duurzaam-verwarmen-en-koelen/volledig-elektrische-warmtepomp/), [inductie](https://www.milieucentraal.nl/energie-besparen/apparaten-en-verlichting/huishoudelijke-apparaten/inductie-kookplaat/), [douche-wtw](https://www.milieucentraal.nl/energie-besparen/duurzaam-warm-water/douche-wtw/) |
| Flat roof, facade without cavity, ventilation cost | **Own estimate, unverified** | None |
| Solar, battery, charger cost | **Not checked** | None |
| Insulation thickness in the score dialog (display only, from `rc`, `bareConstructionRc`, `insulationLambda`) | **Own estimate, unverified** | None |

## Yearly and known work

- **ISDE changes on 1 January 2027.** Check `https://www.rvo.nl/subsidies-financiering/isde/isde-wat-wijzigt-er-2026` and its 2027 page, then update `calc.measures` and `calc.heatPump`.
- Without `EP_ONLINE_API_KEY` the official label is missing and the label is estimated from the build year (2742CG 16 shows E instead of D).
- With a registered label D, our gas estimate for 2742CG 16 is about 1.450 m³; SmartTwin shows 2.110 m³.

## Testing

- `pnpm tenants:check`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- `app/forms/home-plan.test.ts` holds the ISDE rules and a benchmark against Milieu Centraal for an average corner house. If it fails after a number changes, check the source instead of widening the margin.
- In the preview, run 2742CG 16 through all steps for the default tenant and one municipality, on desktop and mobile.
