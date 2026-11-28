# Home scan (flow, calculation, packages)

The planner is a home scan: it starts from the home, scores it per building part, proposes an improvement package and ends with next steps. Solar, battery, heat pump and charger are measures inside a package, not steps of their own.

The product principle is inspired by the SmartTwin quickscan (reference: `https://quickscan-waddinxveen.smarttwin.nl/quickscan/`, test address 2742CG 16). Keep our own branding, copy, images, calculation and 3D house. Never copy SmartTwin's text, images or amounts; its results are only a plausibility check.

## Flow

Steps are `allSteps` in `packages/homescan/src/plan.ts`. Their index is fixed and drives the 3D camera. Components live in `app/components/planner/steps/`.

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

The model is the shared package `@sustainability/homescan` (`packages/homescan`), so Ecoscope runs the same calculation per woning (`apps/ecoscope/app/lib/energie.ts`, with the tenant's `homeplan` calc, packages and schemes). Both apps import it as `@sustainability/homescan`. A change to the model changes both apps: run `pnpm test` from the repo root.

| File | Role |
| --- | --- |
| `packages/homescan/src/homes.ts` | **Config**: assumptions per build period (label, insulation, glass, ventilation, heating, cooking) and model home per type (storeys, exposure, gas factor, own floor/roof). Lives in `calc.homes`, so a tenant can override it (an array replaces the whole array). Ecoscope's estimated label reads it too |
| `packages/homescan/src/building.ts` | Levels and labels, `assumedBuilding()` (period + model home, raised by a better label), surface areas, measure catalogue, `measureOrder`, `measureApplies()`, packages and `recommendedPackage()` |
| `packages/homescan/src/plan.ts` | Form schema, steps and `createPlanModel()`: `buildingFor()`, `selectionFor()`, `calculatePlan()` |
| `packages/homescan/src/calculation.ts` | Every number (`defaultCalc`), overridable per tenant via `calc` |
| `app/tenants/schema.ts`, `default.ts`, `define.ts` (uses `withDefaultPackages`) | Tenant `packages` and their validation |

## Input rules

- Building fields, `packageId` and `selectedMeasures` are `null` while the user hasn't answered. `null` means "use our assumption" (or the recommended package and its required measures), so assumptions keep following year and label.
- Everything on the score step starts from `homes.ts`: no public source has insulation or installations per home (EP-Online neither). Homes from 2018 on (gasloos per Gaswet, 1 July 2018) are assumed to have a full heat pump and induction cooking; older homes a boiler.
- A new address found by `AddressCheck` resets all scan answers and the package.
- Without a registered label, `label` becomes `"unknown"` and is estimated from the build year. Never leave the form's starting label on a found home.
- The ticks in `selectedMeasures` decide what is in the plan. `solarOn`, `battery`, `hp`, `ev` and friends are only that measure's settings. Use `plan.effectiveInput` for what is really in the plan and `plan.input` for the raw form values.
- A battery needs existing panels or solar in the plan.

## Calculation

1. **Heat demand**: transmission per building part (area / Rc, or area × U for glass) plus ventilation. Floors count for `floorLossFactor` because a crawl space is warmer than outside.
2. **Calibration**: the assumed home uses exactly the gas that belongs to its label (`estimateUsage`). A better answer on the score step then lowers usage. Real gas usage from the bill scales the result.
3. **Stacking**: measures switch on one by one in `measureOrder` (insulation → installations → charger → heat pump → solar → battery), so per-measure savings add up to the total. Keep that invariant; a test guards it.
4. **Label after (NTA 8800)**: the class follows from EP2, primary fossil energy in kWh/m² per year (`calc.nta8800.bands`, A++++ … G).
   - Start: the registered EP2 from EP-Online (form field `ep2`) while `label` is still in its class, else `fallbackEp2` (middle of the class).
   - Each scenario returns `primaryUse` (heating, standard hot water `hotWaterKwhPerM2`, fans; gas × 1, electricity × 1,45) and `primarySolar` (all panels on the building, also fed back, × 1,45). Cooking, appliances, the car and the battery don't count, and neither does real usage from the bill.
   - `ep2After = (ep2Now + solarNow/m²) × primaryUse ratio − solarAfter/m²`. A ratio, not a difference, because NTA 8800 assumes standard use that is often far above our calibrated real use.
   - `label`/`labelAfter` use all 11 classes. Everything keyed on A–G (`gasPerM2`, the period `label` in `homes.ts`, `assumedBuilding`, package `labelIn`) uses `baseLabel()`, which counts A+ … A++++ as A.

The gas standing charge only disappears when no gas is left, so a full heat pump needs electric cooking to save it.

## Measure variants

A building part has one measure with one variant (`measureVariants` in `packages/homescan/src/building.ts`, form field `measureVariants`), so it can't be counted twice. `null` or a missing key means the default, which calculates like the measure without a choice. A variant changes cost and ISDE. Only glass and ventilation variants also change the heat demand; insulation variants all reach level `good`.

- `lowTemp` needs a heat pump, existing or in the plan.
- `solarBoiler` is dropped next to a full heat pump.
- `airSealing` is offered for homes built before `calc.measures.airSealingBuiltBefore`.
- The `warmtenet` package exists only in the Waddinxveen tenant. The heat network itself is not in the calculation.

## ISDE rules (RVO, 2026)

Rates and limits are in `calc.measures` and `calc.heatPump`.

- Insulation doubles with two or more insulation measures, or insulation plus a heat pump or solar boiler. Ventilation does not trigger it. The heat network trigger is not modelled.
- Limits in m²: facade 10–170, floor and crawl space 20–130, attic floor 20–130, roof 20–200 (flat and pitched together), glass 3–45.
- Per m²: crawl space € 3, attic floor € 4, triple glass in existing frames € 25 (the HR++ rate), triple glass in new frames € 111. HR++ in new frames uses the HR++ rate of € 25, which RVO doesn't state explicitly.
- Ventilation gets a fixed € 400, only together with at least one insulation measure. Demand-controlled, central balanced and decentral balanced all qualify if they meet RVO's product requirements.
- Solar boiler uses Milieu Centraal's example amounts (€ 1.200 and € 1.800). The real amount depends on the product.
- Not modelled: the biobased bonus, the € 400 for electric cooking (needs the gas meter removed, in practice with a heat network), and exact heat pump amounts per product (we use a typical hybrid of 4 kW and full heat pump of 8 kW).

## Sources and status (checked November 2026)

| Values | Status | Source |
| --- | --- | --- |
| ISDE insulation, glass, ventilation | Official | [RVO isolatie](https://www.rvo.nl/subsidies-financiering/isde/woningeigenaren/isolatiemaatregelen), [RVO ventilatie](https://www.rvo.nl/subsidies-financiering/isde/woningeigenaren/ventilatie) |
| ISDE heat pump | Typical example | [RVO wijzigingen 2026](https://www.rvo.nl/subsidies-financiering/isde/isde-wat-wijzigt-er-2026), Milieu Centraal |
| Cavity wall, floor, pitched roof, glass | Derived from a corner house | Milieu Centraal: [spouwmuur](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/spouwmuurisolatie/), [vloer](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/vloerisolatie/), [dak](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/dakisolatie/), [glas](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/dubbelglas-hr-glas-tripleglas/) |
| Gas and electricity price, gas standing charge, m³ → kWh, boiler efficiency, full heat pump COP | Published tariffs (ACM 2026, Stedin 2026; electricity price is the 2025 average of the large suppliers) | SmartTwin tarievencheck sheet (tab Woonlasten), November 2026 |
| Heat pump and induction cost, shower heat recovery | Published averages | Milieu Centraal: [hybride](https://www.milieucentraal.nl/energie-besparen/duurzaam-verwarmen-en-koelen/hybride-warmtepomp/), [volledig](https://www.milieucentraal.nl/energie-besparen/duurzaam-verwarmen-en-koelen/volledig-elektrische-warmtepomp/), [inductie](https://www.milieucentraal.nl/energie-besparen/apparaten-en-verlichting/huishoudelijke-apparaten/inductie-kookplaat/), [douche-wtw](https://www.milieucentraal.nl/energie-besparen/duurzaam-warm-water/douche-wtw/) |
| Solar boiler cost, subsidy example, 45% hot water saving | Published averages | [Milieu Centraal zonneboiler](https://www.milieucentraal.nl/energie-besparen/duurzaam-warm-water/zonneboiler/) |
| NTA 8800 label classes (EP2 limits), primary energy factors gas 1 and electricity 1,45 | Official | NTA 8800, Regeling energieprestatie gebouwen |
| NTA 8800 hot water per m², start EP2 per class, ratio method for the label after | **Own estimate, unverified** | None |
| Flat roof, facade without cavity, ventilation cost | **Own estimate, unverified** | None |
| Facade outside, crawl space, flat roof inside, attic floor, triple glass, new frames, balanced and decentral ventilation (cost and effect), air sealing, low-temperature heating | **Own estimate, unverified** | None |
| Pitched roof outside | Same price as inside, Milieu Centraal publishes one price | [dak](https://www.milieucentraal.nl/energie-besparen/isoleren-en-besparen/dakisolatie/) |
| Solar, battery, charger cost | **Not checked** | None |
| Insulation thickness in the score dialog (display only, from `rc`, `bareConstructionRc`, `insulationLambda`) | **Own estimate, unverified** | None |

## Yearly and known work

- **ISDE changes on 1 January 2027.** Check `https://www.rvo.nl/subsidies-financiering/isde/isde-wat-wijzigt-er-2027`, then update `calc.measures` and `calc.heatPump`. Proposed as of November 2026: HR++ € 25 → € 30 per m², triple glass in new frames € 111 → € 55 per m², air-water heat pumps € 225 → € 120 per kW.
- Without `EP_ONLINE_API_KEY` the official label is missing and the label is estimated from the build year (2742CG 16 shows E instead of D).
- With a registered label D, our gas estimate for 2742CG 16 is about 1.450 m³; SmartTwin shows 2.110 m³.

## Testing

- `pnpm tenants:check`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- `packages/homescan/src/plan.test.ts` holds the ISDE rules and a benchmark against Milieu Centraal for an average corner house. If it fails after a number changes, check the source instead of widening the margin.
- In the preview, run 2742CG 16 through all steps for the default tenant and one municipality, on desktop and mobile.
