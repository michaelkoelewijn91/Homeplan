---
name: house-3d
description: Build or extend the procedural Three.js 3D house shown next to the Homeplan planner (app/components/house/). Use when adding a new house part or upgrade (e.g. insulation, ventilation, a shed), changing camera views per step, tweaking textures/materials, or making a new procedural 3D building model with Three.js in this project.
---

# Procedural 3D house (Three.js)

Homeplan lives in `apps/homeplan`: every path and `pnpm` command in this skill is relative to that folder (or use `pnpm --filter homeplan <script>` from the root).

The planner shows a house built entirely in code (no `.glb`) in a soft clay-model style: the user's home in a pastel tenant colour, everything around it matte white, low rounded hedges, a street with lamps and white neighbours fading into a light haze. Each scan step flies the camera to a fitting view, and the ticked measures switch parts (panels, battery, car, heat pump) on and off live. The flow is described in [home-scan.md](../../docs/home-scan.md).

## Files

| File | Role |
|---|---|
| `app/components/house/house-world.ts` | `HouseWorld` class: renderer, scene, camera presets, all `build*()` methods, animation loop, `setStep` / `setState` / `setFocus` / `dispose` |
| `app/components/house/textures.ts` | Canvas-drawn textures (sky gradient, pale pavers, solar cells), seeded PRNG so they look the same every load |
| `app/components/house/HouseViewer.tsx` | React wrapper: lazy-loads `house-world` in `useEffect`, passes form state and step, renders caption chip overlay |
| `app/routes/home.tsx` | Builds `houseInput` (today's home, or the ticked measures from `package` on) and renders `<HouseViewer step={…} input={houseInput} focus={focusPart} />` in the right grid column |

Packages: `three` + `@types/three`. Addons import from `three/addons/...`.

## Rules that must hold

- **Browser only.** `house-world` is loaded with dynamic `import()` inside `useEffect` (SSR is on). Never import it statically from a route or component that renders on the server; only `import type`.
- **Dispose everything.** `dispose()` traverses the scene and disposes geometries, materials and their textures. Anything added outside `this.scene` (e.g. extra render targets) needs its own dispose.
- **Respect reduced motion.** `prefers-reduced-motion` → camera jumps instead of tweening, no auto-rotate.
- **State comes from `HouseState`** (a `Pick` of `HomePlanInput`). Add new fields there, then to the deps list of the `setState` effect in `HouseViewer.tsx`.

## Coordinate system and dimensions (metres)

- Origin at the centre of the house footprint, ground at `y = 0`. Front facade faces **+z** ("south"), ridge runs along **x**, so the front roof slope faces the street and the gables are the left/right side walls.
- Constants: `W = 6` width, `D = 8` depth, `H = 5.6` wall height, `R = 3.4` ridge height, `T = 0.3` wall thickness, `EAVE = 0.4`, `GABLE = 0.25`, `ROOF_T = 0.18`.
- Plot runs `x ∈ [-3.9, 3.9]`, `z ∈ [-8, 11.5]`; front yard `z > 4` (driveway left, path to door right), back terrace `z ∈ [-6.2, -4]`.

## How the house is built

- **Facades** (`facade(openings)`): a `Shape` with rectangular holes, extruded by `T`, built facing +z with the outer face at local `z = 0`. Each opening gets frame bars, optional mullions/transoms, a glass plane recessed to `z = -0.16`, and a sill; doors get a wood panel with glass inset instead.
  - The back facade is the same group rotated `π` about y, so **its local x is mirrored** (`local x = -world x`). Things mounted on the back wall (battery, heat pump) are added to `this.backFacade` in local coords: outward is local +z.
- **Side walls**: gable pentagon extruded by `T`, rotated `π/2`. Their rectangular part spans only `±(D/2 - T)` so they don't overlap the front/back walls (overlap causes z-fighting); the gable triangle spans the full depth.
- **Roof**: two `BoxGeometry` slabs placed with `roofSlab(side)` (`side = 1` front, `-1` back), which returns the slab transform, eave point, down-slope and normal vectors. Material array `[trim, trim, tiles, trim, trim, trim]` puts tiles on the top face only. `roofPoint(side, x, along)` gives a point on the roof surface `along` metres below the ridge — use it to place anything on the roof.
- **Texture scale**: textures represent 1 m × 1 m and use `RepeatWrapping`; on boxes/planes set `map.repeat` to the face size in metres. Walls and roofs are flat colours, not textured.
- **Looks**: a `Look` (`wall`, `roof`, `trim`, `door`) paints one dwelling. `this.look` is the user's home (from `houseColor`), `this.clayLook` is white clay for the twin. The apartment block is entirely the user's home, so it uses `this.look` too. `facade()`, `sideWalls()` and `buildHouse()` take one.
- **Neighbours** (`buildNeighbours()`): three solid white terraced houses per side, with windows, a chimney, a garden plot and hedges. Each side has its own cloned materials in `this.ghosts` that fade 0 → 1 and switch `transparent` off once fully visible. Their plots sit 1 cm below ours and the first roof starts past our gable overhang, so nothing z-fights. Presence follows the house type (terraced both, corner right only; semi, detached and apartment none: the block stands on its own).
- **Street** (`buildStreet()`): pavement and road along `z ∈ [11.5, 18.8]`, 120 m long so the fog hides the ends, with white lamp posts.
- **Apartment** (`buildApartment()`): when `type === "apartment"` the house (`houseRoot`, incl. panels, battery, heat pump, charger) pops out and a 4-storey portiekflat (`apartmentRoot`, `AW = 7.2`, `FH = 2.9`, flat roof with parapet, balconies) pops in. The user's flat (`MY_FLOOR`) balcony pulses on step 0. Camera overrides live in `apartmentPresets`. Shared helpers: `this.facade(openings, w, h, parent)` and `this.sideWalls(w, d, h, ridge, parent)`.

## Roof shape and storeys (3DBAG)

- `HouseState` carries `roofKind` (form field, prefilled by the address lookup from the 3DBAG `roofType`) and `floors` (3DBAG `b3_bouwlagen`, passed by `PlannerHouse` in `routes/home.tsx` from `useFoundHome()`, so it is only set while the found address is in the form).
- `buildHouse()` returns `{ back, pitched, flat }`. Both roofs are `roofGroup()`s (inner group in house coordinates, outer group pops around the wall top). Gable triangles, ridge, gutters and the twin's chimney sit in `pitched`; the parapet, coping and deck in `flat`. The twin follows the same toggle; terraced neighbours swap their roof prism for a parapet band (`neighbourRoofs`).
- `roofKind === "flat"` (not apartments) shows the flat roof; `"mixed"` stays pitched.
- `extraStoreys()`: one extra storey (`STOREY` = 2.8 m) when `floors` ≥ 4 on a pitched roof (3DBAG counts the attic) or ≥ 3 on a flat one. Groups in `this.uppers` grow in (`scale.y`), groups in `this.lifted` (roofs, the detached attic window, neighbour roofs) rise by `extra * STOREY`; the terraced neighbours get the storey too. `presetPosition()` frames higher and further out when the storey is there.
- Flat roof solar: `flatPanelPops` (3 × `FLAT_ROWS` = 18, tilted `FLAT_TILT` to the south, front row first) instead of `panelPops`; the solar step uses `flatSolarPreset` (looks down over the parapet) and never `backSolarPreset`.
- Not modelled: bungalows (1 bouwlaag) and more than one extra storey.

## Adding a new part (pattern)

1. Add a `build<Part>()` method and call it in the constructor (after `buildHouse()` if it attaches to `this.backFacade`).
2. Build in a `THREE.Group` with its origin at the base/centre, using the helpers:
   - `this.box(w, h, d, material, parent, [x, y, z])`, `this.rbox(w, h, d, radius, …)` (rounded edges, the default for small parts) and `this.mesh(geometry, material, parent)` all enable cast/receive shadow. `hedgeBlock()`, `plot()`, `paving()` and `chimney()` cover the recurring garden and roof parts.
   - `this.pop(obj, list?)` → a `Pop` that scales in/out smoothly; set `pop.target = 1 | 0` in `setState`.
   - `this.highlight(stepIndex, material)` → that material pulses in the tenant accent colour while the step is active. `step` is the fixed index in `allSteps` (`packages/model/src/plan.ts`); measures use the package step (index 4). Give it its **own** material instance so other objects don't pulse.
3. Toggle it from `setState` based on the new `HouseState` fields.
4. If a new step is added to `allSteps`, add a camera preset `{ pos, target, orbit? }` at that index, shift the later presets and overrides, and update the caption in `HouseViewer.tsx`.

## Camera presets

- Tuned for a viewer about 420 × 340 px (aspect ≈ 1.25). `presetPosition()` pushes the camera back by `max(1, 1.7 / aspect)` so narrow viewports still fit; if a new preset looks cropped, move `pos` further from `target` rather than changing that factor.
- Tweens take 1.6 s with ease-in-out and arc up by up to 3 m mid-flight so the camera never cuts through the house. Grabbing the model cancels the tween; the next step change takes over again.
- `orbit: true` turns on `controls.autoRotate` (used by the `actions` step).
- `preset()` picks the preset: on the package step (`SOLAR_STEP = 4`), once panels spill onto the back slope (more than half of `panelPops`), it returns `backSolarPreset`. `setState` re-frames whenever the preset changes (house type or panel side) and holds newly shown panels back by `SWING_DELAY` so they land after the camera has turned.
- Panels drop in (`pop.lift`, linear progress with ease-out) staggered by `PANEL_STAGGER` instead of scaling.

## Look and feel

- Clay-model palette: the user's home is `houseColor` (tenant `theme.houseColor`, default pastel yellow `#f3d79a`); roof is that colour lerped 20% to white, trim 6% darker. Everything else is `CLAY` off-white; hedges `HEDGE`, lawn `LAWN`, plot sides `SAND`. Accent = tenant `accent` (`this.accent`), car paint = tenant `brand`. No brick or tile textures.
- Soft edges: use `rbox` for small parts (sills, hedges, appliances, chimney); keep plain boxes for walls and roof slabs, where rounding shows seams.
- Lighting: hemisphere light, warm sun from front-right `(9, 16, 13)` with soft 2048 shadows, and a strong cool fill from the back-left so shaded walls stay pastel instead of muddy. `RoomEnvironment` at `environmentIntensity 0.5`, `NeutralToneMapping` (ACES muddies the pastels). The background is a sky gradient texture (`skyTexture()`), with `THREE.Fog(FOG, 30, 78)` washing distant neighbours into haze.
- Keep the highlight pulse subtle (`0.09 ± 0.09` emissive). Stronger values wash out textured materials like the solar cells.

## Scan steps and focus

- Camera presets follow the six scan steps in `allSteps`: address, confirm, household, score, package, actions. Solar, battery, heat pump and charger highlight on the package step (index 4).
- Before the package step the house shows today's situation; from there it follows the ticked measures (`houseInput` in `app/routes/home.tsx`).
- `setFocus(part)` pulses the facade, roof or glass, or shows the floor slab, while that part is edited on the score step.

## Verifying changes

1. `pnpm typecheck` and `pnpm lint`.
2. Start the `dev` preview, **reload the page** after editing `house-world.ts` or `textures.ts` (HMR doesn't rebuild an already-created `HouseWorld`).
3. Click "Verder naar …" through every step and zoom into the viewer to check framing, toggled parts and the highlight. Ignore one-off `504 (Outdated Optimize Dep)` errors right after installing packages; they disappear after a reload.
