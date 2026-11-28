import type { HomePlanInput } from "@sustainability/model";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import type { HousePart } from "~/components/planner/steps/types";
import { paverTexture, skyTexture, solarCellTexture } from "./textures";

/** `floors` is the 3DBAG bouwlagen estimate from the address lookup, when there is one. */
type HouseState = Pick<HomePlanInput, "type" | "solarOn" | "panels" | "battery" | "ev" | "home" | "hp" | "roofKind"> & { floors?: number };

/**
 * Storeys above the standard two under the eaves. 3DBAG counts the attic of a pitched roof as a
 * bouwlaag, so a pitched home needs 4 for a third storey, a flat-roofed one 3.
 */
function extraStoreys(flat: boolean, floors?: number) {
  if (!floors) return 0;
  return floors >= (flat ? 3 : 4) ? 1 : 0;
}

// House dimensions in metres. Front facade faces +z ("south"), ridge runs along x.
const W = 6; // width
const D = 8; // depth
const H = 5.6; // wall height (two storeys)
const R = 3.4; // ridge height above walls
const T = 0.3; // wall thickness
const EAVE = 0.4; // roof overhang past front/back walls
const GABLE = 0.25; // roof overhang past side walls
const ROOF_T = 0.18;
const ALPHA = Math.atan2(R, D / 2);
const ROOF_LEN = Math.hypot(D / 2, R) + EAVE;
const ROOF_W = W + 2 * GABLE;

// Apartment block (portiekflat): same depth as the house, four storeys and a flat roof.
const AW = 7.2; // width
const FH = 2.9; // storey height
const FLOORS = 4;
const AH = FH * FLOORS; // wall height including the parapet
const PARAPET = 0.45;
const MY_FLOOR = 2; // the user's flat, highlighted on the first step

// Flat roof on the house: parapet around a deck, and a third storey when the 3DBAG says so.
const PARAPET_H = 0.5;
const STOREY = 2.8;

const PANEL_W = 1.72;
const PANEL_H = 1.13;
const PANEL_COLS = 3;
const PANEL_ROWS = 4;
// Flat roof: rows tilted to the south inside the parapet.
const FLAT_ROWS = 6;
const FLAT_TILT = 0.21; // ~12°
const FLAT_ROW_PITCH = 1.18;

// Clay-model palette: everything is matte off-white except the user's home, the greenery and the panels.
const CLAY = "#f3f1ec";
const HEDGE = "#a9d98a";
const LAWN = "#d3eabd";
const SAND = "#ebe6dc";
const FOG = "#e9f0f2";

/** Tenant colours used in the scene; `house` paints the user's own home. */
type SceneColors = { accent: string; brand: string; house: string };

/** Materials for one dwelling: the user's home is house-coloured, neighbours are clay. */
type Look = { wall: THREE.Material; roof: THREE.Material; trim: THREE.Material; door: THREE.Material };

type Vec = [number, number, number];
type Preset = { pos: Vec; target: Vec; orbit?: boolean };

/** Camera framing per planner step (same order as `steps`). */
const presets: Preset[] = [
  { pos: [-13, 8.5, 16], target: [0, 3, 1.5] }, // Adres
  { pos: [-10, 6.5, 17], target: [0, 3, 2] }, // Woning
  { pos: [-2.5, 3.6, 15.5], target: [0, 2.9, 3] }, // Huishouden
  { pos: [-11, 9, 15], target: [0, 3.4, 0.5] }, // Woningscore
  { pos: [-13, 13, 15], target: [0, 3.8, 0.5] }, // Verbeterpakket
  { pos: [18, 12.5, 24.5], target: [0, 2, 4.5], orbit: true }, // Vervolgstappen
];

/** Overrides for the twee-onder-een-kap, framing both halves under the shared roof. */
const semiPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-11, 10, 21], target: [3, 3.2, 1.5] },
  1: { pos: [-11, 10, 21], target: [3, 3.2, 1.5] },
  3: { pos: [-11, 10, 21], target: [3, 3.2, 1.5] },
  5: { pos: [20, 12, 19], target: [3, 3, 1.5], orbit: true },
};

/** Overrides for the detached house, framing the garage and the wider plot. */
const detachedPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-12, 9.5, 19.5], target: [1.9, 3, 1] },
  1: { pos: [-12, 9.5, 19.5], target: [1.9, 3, 1] },
  3: { pos: [-12, 9.5, 19.5], target: [1.9, 3, 1] },
  5: { pos: [21, 12, 18], target: [1.9, 3, 0], orbit: true },
};

/** Solar step once panels spill onto the back slope: swing round to look at the back of the roof. */
// Turns around the house like dragging it, zooming out and framing lower so the first-floor windows show too.
const backSolarPreset: Preset = { pos: [4, 13, -17], target: [0, 5.2, 0] };
/** Solar step on a flat roof: look down over the parapet onto the panel rows. */
const flatSolarPreset: Preset = { pos: [-10, 18, 13], target: [0, 4.6, 0] };
const SOLAR_STEP = 4;
/** Delay before panels drop while the camera swings round, so you see them land. */
const SWING_DELAY = 0.9;

/** Overrides for the taller apartment block. */
const apartmentPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-19, 12.5, 24], target: [0, 5.4, 1.5] },
  1: { pos: [-19, 12.5, 24], target: [0, 5.4, 1.5] },
  2: { pos: [-3, 8.2, 17], target: [0, 6.8, 3] },
  3: { pos: [-19, 12.5, 24], target: [0, 5.4, 1.5] },
  4: { pos: [18, 15, 22], target: [0, 5.4, 1.5] },
  5: { pos: [20, 14, 21], target: [0, 5.4, 1.5], orbit: true },
};

type Opening = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  door?: boolean;
  mullionX?: number[];
  transomY?: number[];
};

/** Something that scales in and out when it is switched on or off. */
/** Scales `obj` in/out. `delay` (s) holds a change back for staggering; with `lift` set it drops in from that far above instead of scaling. */
type Pop = { obj: THREE.Object3D; target: number; value: number; full: THREE.Vector3; delay: number; lift: number; baseY: number };

const PANEL_STAGGER = 0.07;
const DROP_TIME = 0.5;

/** Drops in and lands softly, no bounce. */
function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class HouseWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;
  private intersection: IntersectionObserver;
  private onScreen = true;
  private reducedMotion: boolean;
  private aspect = 1;

  private step = 0;
  /** Building part that pulses while the user edits it on the score step. */
  private focus: HousePart | null = null;
  private floorSlabPop!: Pop;
  /** `turn`: swing horizontally around the target instead of flying in a straight line. */
  private tween: { fromPos: THREE.Vector3; fromTarget: THREE.Vector3; t: number; duration: number; turn: boolean } | null = null;

  private pops: Pop[] = [];
  private panelPops: Pop[] = [];
  private batteryPops: Pop[] = [];
  private carPop!: Pop;
  private chargerPop!: Pop;
  private cablePop!: Pop;
  private hybridPop!: Pop;
  private fullPop!: Pop;
  /** Materials of the neighbours that fade in and out; `target` is 0 or 1. */
  private ghosts: { material: THREE.MeshStandardMaterial; target: number; side: "left" | "right" }[] = [];
  private houseRoot = new THREE.Group();
  private apartmentRoot = new THREE.Group();
  private twinRoot = new THREE.Group();
  private twinPop!: Pop;
  private detachedRoot = new THREE.Group();
  private detachedPop!: Pop;
  private housePop!: Pop;
  private apartmentPop!: Pop;
  private variant: "house" | "semi" | "detached" | "apartment" = "house";
  private backPanels = false;
  /** Flat roof instead of the gabled one (`roofKind`, prefilled by the address lookup). */
  private flat = false;
  /** Extra storey above the standard two, eased from 0 to 1. */
  private extra = 0;
  private extraTarget = 0;
  private flatPanelPops: Pop[] = [];
  private pitchedPops: Pop[] = [];
  private flatPops: Pop[] = [];
  /** Groups that rise with the extra storey (roofs, the detached attic window) and the storeys that grow in. */
  private lifted: THREE.Object3D[] = [];
  private uppers: THREE.Object3D[] = [];
  private neighbourRoofs: { pitched: THREE.Object3D; flat: THREE.Object3D }[] = [];
  /** Roof variants of the user's home, where the solar panels are mounted. */
  private pitchedRoof!: THREE.Object3D;
  private flatRoof!: THREE.Object3D;
  private wall!: THREE.MeshStandardMaterial;
  private clay!: THREE.MeshStandardMaterial;
  private frameMat!: THREE.MeshStandardMaterial;
  private sill!: THREE.MeshStandardMaterial;
  private glass!: THREE.MeshPhysicalMaterial;
  private hedge!: THREE.MeshStandardMaterial;
  private lawn!: THREE.MeshStandardMaterial;
  private sand!: THREE.MeshStandardMaterial;
  /** The user's home and the clay neighbours (twin, flats). */
  private look!: Look;
  private clayLook!: Look;
  private fans: THREE.Object3D[] = [];
  /** Materials that pulse in the tenant accent colour while their step is active. */
  private highlights: Record<number, THREE.MeshStandardMaterial[]> = {};

  private accent: THREE.Color;
  private house: THREE.Color;

  constructor(
    private container: HTMLElement,
    private colors: SceneColors,
  ) {
    this.accent = new THREE.Color(colors.accent);
    this.house = new THREE.Color(colors.house);
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Neutral tone mapping keeps the pastels clean instead of muddying them like ACES.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "pan-y";
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();
    this.scene.background = skyTexture();
    // Distant neighbours and the street wash out into a light haze.
    this.scene.fog = new THREE.Fog(FOG, 30, 78);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 32;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.autoRotateSpeed = 0.8;
    // Hand control back to the user as soon as they grab the model.
    this.controls.addEventListener("start", () => {
      this.tween = null;
    });

    this.scene.add(this.houseRoot, this.apartmentRoot, this.twinRoot, this.detachedRoot);
    this.buildLights();
    this.buildMaterials();
    this.buildGround();
    this.buildStreet();
    const own = this.buildHouse();
    this.backFacade = own.back;
    this.pitchedRoof = own.pitched;
    this.flatRoof = own.flat;
    this.buildTwin();
    this.buildDetached();
    this.buildApartment();
    this.buildNeighbours();
    this.buildSolar();
    this.buildBattery();
    this.buildEv();
    this.buildHeatPumps();
    this.buildFloorSlab();
    this.housePop = this.pop(this.houseRoot);
    this.apartmentPop = this.pop(this.apartmentRoot);
    this.twinPop = this.pop(this.twinRoot);
    this.detachedPop = this.pop(this.detachedRoot);
    this.housePop.target = this.housePop.value = 1;
    this.houseRoot.visible = true;
    for (const pop of this.pitchedPops) {
      pop.target = pop.value = 1;
      pop.obj.visible = true;
    }

    this.applyPreset(0, true);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
    });
    this.intersection.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------------------------------------------------------- public API

  setStep(step: number) {
    if (step === this.step) return;
    this.step = step;
    this.applyPreset(step, this.reducedMotion);
  }

  setFocus(part: HousePart | null) {
    this.focus = part;
    this.floorSlabPop.target = part === "floor" ? 1 : 0;
  }

  setState(state: HouseState) {
    const panels = state.solarOn ? state.panels : 0;
    const before = this.preset(this.step);
    const beforeExtra = this.extraTarget;
    this.variant = this.variantOf(state.type);
    this.flat = state.roofKind === "flat" && state.type !== "apartment";
    this.extraTarget = state.type === "apartment" ? 0 : extraStoreys(this.flat, state.floors);
    for (const pop of this.pitchedPops) pop.target = this.flat ? 0 : 1;
    for (const pop of this.flatPops) pop.target = this.flat ? 1 : 0;
    for (const { pitched, flat } of this.neighbourRoofs) {
      pitched.visible = !this.flat;
      flat.visible = this.flat;
    }
    // Panels follow the roof: the other roof's panels go with it.
    const active = this.flat ? this.flatPanelPops : this.panelPops;
    for (const pop of this.flat ? this.panelPops : this.flatPanelPops) {
      pop.target = 0;
      pop.delay = 0;
    }
    this.backPanels = !this.flat && panels > this.panelPops.length / 2;
    // The block is taller / the semi is wider / panels moved to the back, so re-frame the current step if its preset changed.
    const reframe = this.preset(this.step) !== before || this.extraTarget !== beforeExtra;
    const turn = this.step === SOLAR_STEP && this.preset(this.step) !== before && (before === backSolarPreset || this.preset(this.step) === backSolarPreset);
    if (reframe) this.applyPreset(this.step, this.reducedMotion, turn);
    const swing = reframe && this.step === SOLAR_STEP && !this.reducedMotion ? SWING_DELAY : 0;
    // Stagger only the panels that change: new ones appear in order, removed ones go last-first.
    let shown = 0;
    let hidden = 0;
    const changing = active.filter((pop, i) => pop.target !== (i < panels ? 1 : 0)).length;
    active.forEach((pop, i) => {
      const target = i < panels ? 1 : 0;
      if (pop.target === target) return;
      pop.target = target;
      if (this.reducedMotion) return;
      pop.delay = target ? swing + shown++ * PANEL_STAGGER : (changing - 1 - hidden++) * PANEL_STAGGER;
    });
    const modules = state.battery / 5;
    this.batteryPops.forEach((pop, i) => (pop.target = i < modules ? 1 : 0));
    this.carPop.target = state.ev && state.type !== "apartment" ? 1 : 0;
    this.chargerPop.target = state.ev && state.home > 0 ? 1 : 0;
    this.cablePop.target = state.ev && state.home > 0 ? 1 : 0;
    this.hybridPop.target = state.hp === "hybrid" ? 1 : 0;
    this.fullPop.target = state.hp === "full" ? 1 : 0;
    const apartment = state.type === "apartment";
    // Neighbours only for terraced and corner houses; the apartment block stands on its own.
    const both = state.type === "terraced";
    const semi = state.type === "semi";
    const one = state.type === "corner";
    for (const ghost of this.ghosts) {
      const present = ghost.side === "left" ? both : both || one;
      ghost.target = present ? 1 : 0;
    }
    this.housePop.target = apartment ? 0 : 1;
    this.apartmentPop.target = apartment ? 1 : 0;
    const detached = state.type === "detached";
    this.twinPop.target = semi ? 1 : 0;
    this.detachedPop.target = detached ? 1 : 0;
  }

  private variantOf(type: HouseState["type"]) {
    return type === "apartment" || type === "semi" || type === "detached" ? type : "house";
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.intersection.disconnect();
    this.controls.dispose();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      for (const material of [obj.material].flat() as THREE.Material[]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
        material.dispose();
      }
    });
    textures.forEach((texture) => texture.dispose());
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------- loop

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    if (!this.tween) this.applyPreset(this.step, true);
  }

  /** Narrow viewports pull the camera back so the subject still fits. */
  private preset(step: number) {
    const overrides: Partial<Record<number, Preset>> = { house: {}, semi: semiPresets, detached: detachedPresets, apartment: apartmentPresets }[this.variant];
    if (step === SOLAR_STEP && this.flat) return flatSolarPreset;
    if (step === SOLAR_STEP && this.backPanels && this.variant !== "apartment") return backSolarPreset;
    return overrides[step] ?? presets[step];
  }

  private presetPosition(step: number) {
    const preset = this.preset(step);
    // A taller home: frame it higher and from a little further away.
    const rise = this.extraTarget * STOREY;
    const target = new THREE.Vector3(...preset.target).add(new THREE.Vector3(0, rise * 0.6, 0));
    const offset = new THREE.Vector3(...preset.pos).sub(target);
    offset.multiplyScalar(Math.max(1, 1.7 / this.aspect) * (1 + rise * 0.04));
    return { pos: target.clone().add(offset), target };
  }

  private applyPreset(step: number, instant: boolean, turn = false) {
    this.controls.autoRotate = !!this.preset(step).orbit && !this.reducedMotion;
    if (instant) {
      const { pos, target } = this.presetPosition(step);
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.tween = null;
      return;
    }
    this.tween = {
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      t: 0,
      duration: turn ? 1.2 : 1.6,
      turn,
    };
  }

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const time = this.clock.elapsedTime;
    if (!this.onScreen) return;

    if (this.tween) {
      this.tween.t += dt / this.tween.duration;
      const k = easeInOut(Math.min(this.tween.t, 1));
      const { pos, target } = this.presetPosition(this.step);
      this.controls.target.lerpVectors(this.tween.fromTarget, target, k);
      if (this.tween.turn) {
        // Orbit: interpolate the camera's offset from the target in spherical coordinates, turning the short way round.
        const from = new THREE.Spherical().setFromVector3(this.tween.fromPos.clone().sub(this.tween.fromTarget));
        const to = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
        let dTheta = (to.theta - from.theta) % (Math.PI * 2);
        if (dTheta > Math.PI) dTheta -= Math.PI * 2;
        if (dTheta < -Math.PI) dTheta += Math.PI * 2;
        const offset = new THREE.Spherical(
          THREE.MathUtils.lerp(from.radius, to.radius, k),
          THREE.MathUtils.lerp(from.phi, to.phi, k),
          from.theta + dTheta * k,
        );
        this.camera.position.setFromSpherical(offset).add(this.controls.target);
      } else {
        // Arc a little upwards mid-flight so the camera never cuts through the house.
        const lift = Math.sin(k * Math.PI) * 3;
        this.camera.position.lerpVectors(this.tween.fromPos, pos, k).y += lift;
      }
      if (this.tween.t >= 1) this.tween = null;
    }
    this.controls.update(dt);

    const ease = 1 - Math.exp(-dt * 9);
    for (const pop of this.pops) {
      if (pop.delay > 0) {
        pop.delay -= dt;
        continue;
      }
      if (pop.lift) {
        // Drop: linear progress, eased into a soft landing; reversed it lifts off again.
        const step = this.reducedMotion ? 1 : dt / DROP_TIME;
        pop.value = pop.target > pop.value ? Math.min(pop.value + step, 1) : Math.max(pop.value - step, 0);
        pop.obj.visible = pop.value > 0;
        pop.obj.position.y = pop.baseY + (1 - easeOutCubic(pop.value)) * pop.lift;
        continue;
      }
      pop.value += (pop.target - pop.value) * ease;
      if (Math.abs(pop.target - pop.value) < 0.001) pop.value = pop.target;
      pop.obj.visible = pop.value > 0.001;
      pop.obj.scale.copy(pop.full).multiplyScalar(Math.max(pop.value, 0.0001));
    }

    this.extra += (this.extraTarget - this.extra) * ease;
    if (Math.abs(this.extraTarget - this.extra) < 0.001) this.extra = this.extraTarget;
    for (const group of this.lifted) group.position.y = this.extra * STOREY;
    for (const upper of this.uppers) {
      upper.visible = this.extra > 0.001;
      upper.scale.y = Math.max(this.extra, 0.0001);
    }

    for (const { material, target } of this.ghosts) {
      material.opacity += (target - material.opacity) * ease;
      if (Math.abs(target - material.opacity) < 0.002) material.opacity = target;
      material.visible = material.opacity > 0.01;
      // Only blend while fading, so fully visible neighbours sort and shade like solid clay.
      const transparent = material.opacity < 1;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
    }

    // Lights go on inside on the household step, and the windows glow while glass is being edited.
    const glow = this.step === 2 || this.focus === "glass" ? 1.1 : 0;
    this.glass.emissiveIntensity += (glow - this.glass.emissiveIntensity) * ease;

    const pulse = 0.09 + 0.09 * Math.sin(time * 3.2);
    for (const [step, materials] of Object.entries(this.highlights)) {
      const active = Number(step) === this.step;
      for (const material of materials) {
        material.emissive.copy(this.accent);
        material.emissiveIntensity += ((active ? pulse : 0) - material.emissiveIntensity) * ease;
      }
    }

    const focusPulse = 0.12 + 0.1 * Math.sin(time * 3.2);
    for (const [part, material] of [["facade", this.look.wall], ["roof", this.look.roof]] as const) {
      const standard = material as THREE.MeshStandardMaterial;
      standard.emissive.copy(this.accent);
      standard.emissiveIntensity += ((this.focus === part ? focusPulse : 0) - standard.emissiveIntensity) * ease;
    }

    for (const fan of this.fans) fan.rotation.z -= dt * 9;

    this.renderer.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------------- helpers

  private pop(obj: THREE.Object3D, list?: Pop[]) {
    const pop: Pop = { obj, target: 0, value: 0, full: obj.scale.clone(), delay: 0, lift: 0, baseY: obj.position.y };
    obj.visible = false;
    this.pops.push(pop);
    list?.push(pop);
    return pop;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private box(w: number, h: number, d: number, material: THREE.Material | THREE.Material[], parent: THREE.Object3D, at: Vec) {
    const mesh = this.mesh(new THREE.BoxGeometry(w, h, d), material, parent);
    mesh.position.set(...at);
    return mesh;
  }

  /** Box with softly rounded edges, the clay-model look. `radius` must be under half the smallest side. */
  private rbox(w: number, h: number, d: number, radius: number, material: THREE.Material, parent: THREE.Object3D, at: Vec) {
    const mesh = this.mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material, parent);
    mesh.position.set(...at);
    return mesh;
  }

  /** Low rounded hedge covering `x ∈ [x0, x1]`, `z ∈ [z0, z1]`. */
  private hedgeBlock(parent: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, material = this.hedge, h = 0.55) {
    if (x1 - x0 < 0.3) return;
    this.rbox(x1 - x0, h, z1 - z0, 0.14, material, parent, [(x0 + x1) / 2, h / 2, (z0 + z1) / 2]);
  }

  /** Plot slab with lawn on top and pale sand sides; `top` is the lawn height. */
  private plot(parent: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, top = 0, lawn = this.lawn, sand = this.sand) {
    return this.box(x1 - x0, 0.35, z1 - z0, [sand, sand, lawn, sand, sand, sand], parent, [(x0 + x1) / 2, top - 0.175, (z0 + z1) / 2]);
  }

  /** Flat paving strip just above the lawn. */
  private paving(parent: THREE.Object3D, x0: number, x1: number, za: number, zb: number, material?: THREE.Material, y = 0.012) {
    if (!material) {
      const map = paverTexture();
      map.repeat.set(x1 - x0, zb - za);
      material = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, zb - za), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, y, (za + zb) / 2);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private highlight(step: number, material: THREE.MeshStandardMaterial) {
    (this.highlights[step] ??= []).push(material);
    return material;
  }

  // ---------------------------------------------------------------- scene

  private buildLights() {
    this.scene.add(new THREE.HemisphereLight("#f4f8ff", "#e3e6dc", 1.15));
    const sun = new THREE.DirectionalLight("#fff6e8", 2.9);
    sun.position.set(9, 16, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    this.scene.add(sun);
    // Cool fill from the back-left so shaded walls stay light and airy.
    const fill = new THREE.DirectionalLight("#f1f4fb", 2.4);
    fill.position.set(-12, 8, -10);
    this.scene.add(fill);
  }

  private buildGround() {
    this.plot(this.scene, -3.9, 3.9, -8, 11.5).castShadow = true;

    // Soft contact shadow below the floating plot.
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.08 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -0.36;
    catcher.receiveShadow = true;
    this.scene.add(catcher);

    this.paving(this.scene, -3.7, -0.3, D / 2, 11.5); // driveway
    this.paving(this.scene, 1.15, 2.25, D / 2, 11.5); // path to the front door
    this.paving(this.scene, -W / 2, W / 2, -D / 2 - 2.2, -D / 2); // back terrace

    // Front garden: low hedges along the street and beside the path, gaps for the driveway and path.
    this.hedgeBlock(this.scene, -0.2, 1.05, 10.85, 11.3);
    this.hedgeBlock(this.scene, 0.6, 1.05, 7.6, 10.85);
    this.hedgeBlock(this.scene, 2.35, 3.6, 10.85, 11.3);
    this.hedgeBlock(this.scene, 3.15, 3.6, 7.6, 10.85);
  }

  /** Pavement and street in front of the plot, with slender white street lamps. */
  private buildStreet() {
    const len = 120;
    const map = paverTexture();
    map.repeat.set(len, 1.8);
    const pavement = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    const road = new THREE.MeshStandardMaterial({ color: "#e2e1dd", roughness: 1 });
    const sand = this.sand;
    this.box(len, 0.35, 1.8, [sand, sand, pavement, sand, sand, sand], this.scene, [0, -0.175, 12.4]);
    this.box(len, 0.23, 5.5, [sand, sand, road, sand, sand, sand], this.scene, [0, -0.235, 16.05]);
    const kerb = this.rbox(len, 0.1, 0.22, 0.04, this.clay, this.scene, [0, -0.03, 13.2]);
    kerb.castShadow = false;

    for (const x of [-4.6, 6.6, -16, 21]) {
      const lamp = new THREE.Group();
      this.rbox(0.22, 0.3, 0.22, 0.05, this.clay, lamp, [0, 0.15, 0]);
      const post = this.mesh(new THREE.CylinderGeometry(0.045, 0.065, 4.1, 16), this.clay, lamp);
      post.position.y = 2.05;
      this.rbox(0.09, 0.09, 1.0, 0.04, this.clay, lamp, [0, 4.06, 0.45]);
      this.rbox(0.26, 0.09, 0.62, 0.04, this.clay, lamp, [0, 4.0, 1.0]);
      lamp.position.set(x, 0, 12.75);
      this.scene.add(lamp);
    }
  }

  private buildMaterials() {
    const white = new THREE.Color("#ffffff");
    this.wall = new THREE.MeshStandardMaterial({ color: this.house, roughness: 0.92 });
    this.clay = new THREE.MeshStandardMaterial({ color: CLAY, roughness: 0.95 });
    this.frameMat = new THREE.MeshStandardMaterial({ color: "#fdfdfb", roughness: 0.7 });
    this.sill = new THREE.MeshStandardMaterial({ color: "#f8f7f3", roughness: 0.8 });
    this.hedge = new THREE.MeshStandardMaterial({ color: HEDGE, roughness: 1 });
    this.lawn = new THREE.MeshStandardMaterial({ color: LAWN, roughness: 1 });
    this.sand = new THREE.MeshStandardMaterial({ color: SAND, roughness: 1 });
    this.glass = new THREE.MeshPhysicalMaterial({
      color: "#cfe2ec",
      roughness: 0.08,
      metalness: 0,
      envMapIntensity: 1.3,
      emissive: new THREE.Color("#ffcf8a"),
      emissiveIntensity: 0,
    });
    this.look = {
      wall: this.wall,
      roof: new THREE.MeshStandardMaterial({ color: this.house.clone().lerp(white, 0.2), roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: this.house.clone().multiplyScalar(0.94), roughness: 0.85 }),
      door: new THREE.MeshStandardMaterial({ color: this.house.clone().lerp(white, 0.4), roughness: 0.7 }),
    };
    this.clayLook = {
      wall: this.clay,
      roof: new THREE.MeshStandardMaterial({ color: "#f8f7f4", roughness: 0.9 }),
      trim: this.clay,
      door: this.frameMat,
    };
  }

  /** Wall with openings, frames and glass. Built facing +z, outer face at local z = 0. */
  private facade(openings: Opening[], width: number, height: number, parent: THREE.Object3D, look: Look = this.look) {
    const group = new THREE.Group();
    const shape = new THREE.Shape()
      .moveTo(-width / 2, 0)
      .lineTo(width / 2, 0)
      .lineTo(width / 2, height)
      .lineTo(-width / 2, height)
      .lineTo(-width / 2, 0);
    for (const o of openings) {
      shape.holes.push(new THREE.Path().moveTo(o.x0, o.y0).lineTo(o.x0, o.y1).lineTo(o.x1, o.y1).lineTo(o.x1, o.y0).lineTo(o.x0, o.y0));
    }
    const wall = this.mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }), look.wall, group);
    wall.position.z = -T;

    for (const o of openings) {
      const w = o.x1 - o.x0;
      const h = o.y1 - o.y0;
      const cx = (o.x0 + o.x1) / 2;
      const cy = (o.y0 + o.y1) / 2;
      const f = 0.08;
      const bar = (bw: number, bh: number, x: number, y: number) => this.box(bw, bh, 0.12, this.frameMat, group, [x, y, -0.09]);
      bar(w, f, cx, o.y1 - f / 2);
      bar(f, h, o.x0 + f / 2, cy);
      bar(f, h, o.x1 - f / 2, cy);
      if (o.door) {
        this.box(w - 2 * f, h - f, 0.06, look.door, group, [cx, cy - f / 2, -0.13]);
        this.box(w - 2 * f - 0.3, h * 0.5, 0.07, this.glass, group, [cx, cy + h * 0.12, -0.125]);
        this.box(0.04, 0.22, 0.06, this.sill, group, [o.x0 + f + 0.08, cy - 0.1, -0.08]);
        continue;
      }
      bar(w, f, cx, o.y0 + f / 2);
      for (const x of o.mullionX ?? []) bar(f * 0.8, h, x, cy);
      for (const y of o.transomY ?? []) bar(w, f * 0.8, cx, y);
      const pane = this.mesh(new THREE.PlaneGeometry(w, h), this.glass, group);
      pane.position.set(cx, cy, -0.16);
      this.rbox(w + 0.14, 0.07, 0.22, 0.025, this.sill, group, [cx, o.y0 - 0.035, 0.02]);
    }
    parent.add(group);
    return group;
  }

  /** Side walls between front and back facades, with a gable on top when `ridge > 0`. */
  private sideWalls(width: number, depth: number, height: number, ridge: number, parent: THREE.Object3D, material: THREE.Material) {
    const a = depth / 2 - T;
    const shape = new THREE.Shape().moveTo(-a, 0).lineTo(a, 0).lineTo(a, height);
    if (ridge > 0) shape.lineTo(depth / 2, height).lineTo(0, height + ridge).lineTo(-depth / 2, height);
    shape.lineTo(-a, height).lineTo(-a, 0);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
    for (const x of [-width / 2, width / 2 - T]) {
      const side = this.mesh(geometry, material, parent);
      side.rotation.y = Math.PI / 2;
      side.position.x = x;
    }
  }

  /**
   * Builds the gabled house into `house` and returns its back facade.
   * The roof spans `x ∈ [roofX0, roofX1]` so an attached twin can share one continuous roof.
   */
  private buildHouse(house: THREE.Object3D = this.houseRoot, roofX0 = -ROOF_W / 2, roofX1 = ROOF_W / 2, look: Look = this.look) {
    const facade = (openings: Opening[]) => this.facade(openings, W, H, house, look);
    const roofW = roofX1 - roofX0;
    const roofCx = (roofX0 + roofX1) / 2;

    const front = facade([
      { x0: -2.45, x1: 0.45, y0: 0.7, y1: 2.45, mullionX: [-1.85], transomY: [1.05] },
      { x0: 1.2, x1: 2.2, y0: 0, y1: 2.35, door: true },
      { x0: -2.45, x1: 0.45, y0: 3.3, y1: 5.0, mullionX: [-1.85], transomY: [3.65] },
      { x0: 1.2, x1: 2.3, y0: 4.0, y1: 4.9 },
    ]);
    front.position.z = D / 2;

    const back = facade([
      { x0: -0.3, x1: 2.45, y0: 0, y1: 2.35, mullionX: [1.075] },
      { x0: -2.4, x1: -0.9, y0: 3.4, y1: 4.9 },
      { x0: 0.4, x1: 2.0, y0: 3.4, y1: 4.9, mullionX: [1.2] },
    ]);
    back.position.z = -D / 2;
    back.rotation.y = Math.PI;

    // Side walls between the front and back walls; the gable triangles belong to the pitched roof.
    this.sideWalls(W, D, H, 0, house, look.wall);

    // Optional third storey, grown in from the top of the walls when the 3DBAG reports one.
    const upper = new THREE.Group();
    upper.position.y = H;
    house.add(upper);
    this.uppers.push(upper);
    const upperFront = this.facade(
      [
        { x0: -2.45, x1: 0.45, y0: 0.6, y1: 2.2, mullionX: [-1.85] },
        { x0: 1.2, x1: 2.3, y0: 1.0, y1: 2.1 },
      ],
      W,
      STOREY,
      upper,
      look,
    );
    upperFront.position.z = D / 2;
    const upperBack = this.facade(
      [
        { x0: -2.4, x1: -0.9, y0: 0.6, y1: 2.1 },
        { x0: 0.4, x1: 2.0, y0: 0.6, y1: 2.1, mullionX: [1.2] },
      ],
      W,
      STOREY,
      upper,
      look,
    );
    upperBack.position.z = -D / 2;
    upperBack.rotation.y = Math.PI;
    this.sideWalls(W, D, STOREY, 0, upper, look.wall);

    // Everything on top rises with the extra storey.
    const top = new THREE.Group();
    house.add(top);
    this.lifted.push(top);
    const pitched = this.roofGroup(top, this.pitchedPops);
    const flat = this.roofGroup(top, this.flatPops);

    // Pitched: gables, two smooth slabs, ridge cap, gutters and a chimney (twin only).
    const { roof: deck, trim } = look;
    const gableShape = new THREE.Shape().moveTo(-D / 2, H).lineTo(D / 2, H).lineTo(0, H + R).lineTo(-D / 2, H);
    const gable = new THREE.ExtrudeGeometry(gableShape, { depth: T, bevelEnabled: false });
    for (const x of [-W / 2, W / 2 - T]) {
      const side = this.mesh(gable, look.wall, pitched);
      side.rotation.y = Math.PI / 2;
      side.position.x = x;
    }
    for (const side of [1, -1]) {
      const { slab, eave } = this.roofSlab(side);
      const roof = this.mesh(new THREE.BoxGeometry(roofW, ROOF_T, ROOF_LEN), [trim, trim, deck, trim, trim, trim], pitched);
      roof.position.copy(slab.position).x = roofCx;
      roof.rotation.copy(slab.rotation);
      this.rbox(roofW, 0.14, 0.16, 0.05, trim, pitched, [roofCx, eave.y - 0.06, eave.z + side * 0.06]);
    }
    const ridge = this.mesh(new THREE.CylinderGeometry(0.12, 0.12, roofW, 20), trim, pitched);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(roofCx, H + R + ROOF_T / Math.cos(ALPHA) - 0.02, 0);
    // No chimney on the user's home: the back-slope solar panels sit where it would be.
    if (house !== this.houseRoot) this.chimney(pitched, -2.1, look);

    // Flat: a deck inside a low parapet with a coping, like most Dutch flat-roofed homes.
    this.box(W - 2 * T, 0.12, D - 2 * T, deck, flat, [0, H + 0.06, 0]).castShadow = false;
    for (const z of [D / 2 - T / 2, -D / 2 + T / 2]) this.box(W, PARAPET_H, T, look.wall, flat, [0, H + PARAPET_H / 2, z]);
    for (const x of [W / 2 - T / 2, -W / 2 + T / 2]) this.box(T, PARAPET_H, D - 2 * T, look.wall, flat, [x, H + PARAPET_H / 2, 0]);
    const cope = T + 0.12;
    for (const z of [D / 2 - T / 2 + 0.06, -D / 2 + T / 2 - 0.06]) this.box(W + 0.12, 0.08, cope, trim, flat, [0, H + PARAPET_H + 0.04, z]);
    for (const x of [W / 2 - T / 2 + 0.06, -W / 2 + T / 2 - 0.06]) this.box(cope, 0.08, D, trim, flat, [x, H + PARAPET_H + 0.04, 0]);

    // Canopy over the front door.
    this.rbox(1.5, 0.12, 0.75, 0.05, trim, house, [1.7, 2.62, D / 2 + 0.37]);
    return { back, pitched, flat };
  }

  /**
   * A roof variant that pops in and out around the top of the walls. Returns the inner group,
   * which uses house coordinates (y from the ground) so the roof helpers work as they are.
   */
  private roofGroup(parent: THREE.Object3D, list: Pop[]) {
    const outer = new THREE.Group();
    outer.position.y = H;
    const inner = new THREE.Group();
    inner.position.y = -H;
    outer.add(inner);
    parent.add(outer);
    this.pop(outer, list);
    return inner;
  }

  /**
   * Twee-onder-een-kap: the attached neighbour on the right, a mirror image of the house
   * under one continuous roof, with its own garden, driveway and a low hedge behind the terraces.
   * `twinRoot` sits on the party wall's far side (x = W) so it pops in around its own centre.
   */
  private buildTwin() {
    const root = this.twinRoot;
    root.position.x = W;
    // Mirror about the party wall (world x = W / 2): world x = W - local x.
    const mirror = new THREE.Group();
    mirror.scale.x = -1;
    root.add(mirror);
    // Our roof already overhangs the party wall by GABLE, so the twin's roof stops where ours ends.
    this.buildHouse(mirror, -ROOF_W / 2, W / 2 - GABLE, this.clayLook);

    // Ground in root coords (world x - W): plot strip right of ours, plus mirrored paving.
    const plotX0 = 3.9 - W;
    const plotX1 = 9.9 - W;
    this.plot(root, plotX0, plotX1, -8, 11.5);
    this.paving(root, 0.3, 3.7, D / 2, 11.5); // driveway on the free side
    this.paving(root, -2.25, -1.15, D / 2, 11.5); // path to the front door, next to ours
    this.paving(root, -W / 2, W / 2, -D / 2 - 2.2, -D / 2); // back terrace

    // Front garden hedges (mirror of ours) and a low hedge on the party line behind both terraces.
    this.hedgeBlock(root, -1.05, 0.2, 10.85, 11.3);
    this.hedgeBlock(root, -1.05, -0.6, 7.6, 10.85);
    this.hedgeBlock(root, -W / 2 - 0.25, -W / 2 + 0.25, -D / 2 - 3.9, -D / 2 - 2.25, this.hedge, 0.8);
  }

  /**
   * Vrijstaand: windows in the free left gable, a flat-roofed garage on the right with its
   * own paving, a wider plot with hedges around the sides and back, and a tree in the back garden.
   */
  private buildDetached() {
    const root = this.detachedRoot;
    const { trim } = this.look;

    // Windows on the free left gable (outer face at x = -W/2).
    const gable = new THREE.Group();
    gable.rotation.y = -Math.PI / 2; // local x → world +z, local +z (outward) → world -x
    gable.position.x = -W / 2;
    root.add(gable);
    const sideWindow = (x0: number, x1: number, y0: number, y1: number, mullionX: number[] = [], parent: THREE.Object3D = gable) => {
      const w = x1 - x0;
      const h = y1 - y0;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const f = 0.08;
      const bar = (bw: number, bh: number, x: number, y: number) => this.box(bw, bh, 0.06, this.frameMat, parent, [x, y, 0.03]);
      const pane = this.mesh(new THREE.PlaneGeometry(w, h), this.glass, parent);
      pane.position.set(cx, cy, 0.008);
      bar(w, f, cx, y1 - f / 2);
      bar(w, f, cx, y0 + f / 2);
      bar(f, h, x0 + f / 2, cy);
      bar(f, h, x1 - f / 2, cy);
      for (const x of mullionX) bar(f * 0.8, h, x, cy);
      this.rbox(w + 0.14, 0.07, 0.2, 0.025, this.sill, parent, [cx, y0 - 0.035, 0.1]);
    };
    sideWindow(-1.6, 0.8, 0.8, 2.35, [-0.4]);
    sideWindow(-1.3, 0.5, 3.35, 4.85, [-0.4]);
    // The attic window sits in the gable: it rises with the roof and goes when the roof is flat.
    const lift = new THREE.Group();
    gable.add(lift);
    this.lifted.push(lift);
    const attic = new THREE.Group();
    attic.position.y = 6.75;
    lift.add(attic);
    sideWindow(-0.45, 0.45, -0.45, 0.45, [], attic);
    this.pop(attic, this.pitchedPops);

    // Garage: block extruded up from its footprint so UVs stay in metres.
    const gx0 = 3.5;
    const gx1 = 6.7;
    const gz0 = -1.6;
    const gz1 = D / 2;
    const gh = 2.75;
    const footprint = new THREE.Shape().moveTo(gx0, -gz1).lineTo(gx1, -gz1).lineTo(gx1, -gz0).lineTo(gx0, -gz0).lineTo(gx0, -gz1);
    const garage = this.mesh(new THREE.ExtrudeGeometry(footprint, { depth: gh, bevelEnabled: false }), this.wall, root);
    garage.rotation.x = -Math.PI / 2; // shape (x, y) → world (x, -y), extrusion → up
    const gcx = (gx0 + gx1) / 2;
    this.rbox(gx1 - gx0 + 0.24, 0.24, gz1 - gz0 + 0.24, 0.08, trim, root, [gcx, gh + 0.12, (gz0 + gz1) / 2]);
    // Sectional door with horizontal panels.
    const doorW = 2.5;
    const doorH = 2.2;
    this.box(doorW + 0.16, doorH + 0.08, 0.04, this.frameMat, root, [gcx, (doorH + 0.08) / 2, gz1 + 0.02]);
    this.box(doorW, doorH, 0.04, this.look.door, root, [gcx, doorH / 2, gz1 + 0.04]);
    for (let i = 1; i < 4; i++) this.box(doorW, 0.025, 0.02, trim, root, [gcx, (i * doorH) / 4, gz1 + 0.07]);
    const lamp = new THREE.MeshStandardMaterial({ color: "#fff6dd", emissive: "#fff1c9", emissiveIntensity: 0.5 });
    this.box(0.14, 0.22, 0.1, lamp, root, [gx1 - 0.18, 2.45, gz1 + 0.05]);

    // Wider plot to the right, paving in front of the garage.
    const plotX1 = 7.7;
    const z0 = -8;
    const z1 = 11.5;
    this.plot(root, 3.9, plotX1, z0, z1);
    this.paving(root, gx0, gx1, gz1, z1).castShadow = false;

    // Hedges along the sides (house depth and back garden) and across the back.
    const hh = 1.1;
    const ht = 0.5;
    this.hedgeBlock(root, -3.9, -3.9 + ht, z0, gz1, this.hedge, hh);
    this.hedgeBlock(root, plotX1 - ht, plotX1, z0, gz1, this.hedge, hh);
    this.hedgeBlock(root, -3.9 + ht, plotX1 - ht, z0, z0 + ht, this.hedge, hh);
    this.hedgeBlock(root, gx1 + 0.1, plotX1, 10.85, 11.3);

    // Tree in the back garden: soft round crowns on a pale trunk.
    const bark = new THREE.MeshStandardMaterial({ color: "#dccbb4", roughness: 1 });
    const leaves = new THREE.MeshStandardMaterial({ color: "#b4df92", roughness: 0.95 });
    const trunk = this.mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 16), bark, root);
    trunk.position.set(-2.2, 1.3, -6.6);
    for (const [x, y, z, r] of [
      [-2.2, 3.4, -6.6, 1.25],
      [-1.6, 3.0, -6.3, 0.85],
      [-2.7, 2.9, -6.9, 0.8],
    ]) {
      const crown = this.mesh(new THREE.IcosahedronGeometry(r, 4), leaves, root);
      crown.position.set(x, y, z);
    }
  }

  private backFacade!: THREE.Group;

  /** Transform for a roof slab: side 1 is the front (+z), -1 the back. */
  private roofSlab(side: number) {
    const ridge = new THREE.Vector3(0, H + R, 0);
    const down = new THREE.Vector3(0, -Math.sin(ALPHA), side * Math.cos(ALPHA));
    const normal = new THREE.Vector3(0, Math.cos(ALPHA), side * Math.sin(ALPHA));
    const slab = new THREE.Object3D();
    slab.rotation.x = side * ALPHA;
    slab.position.copy(ridge).addScaledVector(down, ROOF_LEN / 2).addScaledVector(normal, ROOF_T / 2);
    const eave = ridge.clone().addScaledVector(down, ROOF_LEN).addScaledVector(normal, ROOF_T / 2);
    return { slab, eave, down, normal };
  }

  /** House-coloured chimney on the back slab, at house-local `x`. */
  private chimney(parent: THREE.Object3D, x: number, look: Look) {
    const p = this.roofPoint(-1, x, 1.0);
    this.rbox(0.62, 1.5, 0.62, 0.06, look.wall, parent, [p.x, p.y + 0.35, p.z]);
    this.rbox(0.8, 0.14, 0.8, 0.05, look.trim, parent, [p.x, p.y + 1.15, p.z]);
    const pot = this.mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 16), look.roof, parent);
    pot.position.set(p.x, p.y + 1.37, p.z);
  }

  /** A point on top of a roof slab, `along` metres down from the ridge. */
  private roofPoint(side: number, x: number, along: number) {
    const { down, normal } = this.roofSlab(side);
    return new THREE.Vector3(x, H + R, 0).addScaledVector(down, along).addScaledVector(normal, ROOF_T);
  }

  /**
   * White clay neighbours: three terraced houses on each side, continuing our roof line.
   * Each side has its own fading materials. The apartment block stands on its own.
   */
  private buildNeighbours() {
    const paverMap = paverTexture();
    paverMap.repeat.set(1, 11.5 - D / 2);
    const paver = new THREE.MeshStandardMaterial({ map: paverMap, roughness: 0.9 });
    const materials = (side: "left" | "right") => {
      const fade = <M extends THREE.MeshStandardMaterial>(base: M) => {
        const material = base.clone() as M;
        material.transparent = true;
        material.opacity = 0;
        material.visible = false;
        this.ghosts.push({ material, target: 0, side });
        return material;
      };
      return {
        clay: fade(this.clay),
        roof: fade(this.clayLook.roof as THREE.MeshStandardMaterial),
        glass: fade(this.glass),
        hedge: fade(this.hedge),
        lawn: fade(this.lawn),
        sand: fade(this.sand),
        paver: fade(paver),
      };
    };
    type Mats = ReturnType<typeof materials>;

    // Window: frame bars standing proud of the wall so the glass reads as recessed, plus a sill.
    // `dir` is +1 on a front wall (z = D/2), -1 on a back wall.
    const addWindow = (group: THREE.Object3D, m: Mats, x0: number, x1: number, y0: number, y1: number, z: number, dir: number, bars = true) => {
      const w = x1 - x0;
      const h = y1 - y0;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      this.box(w, h, 0.02, m.glass, group, [cx, cy, z + dir * 0.01]).castShadow = false;
      if (bars) {
        const f = 0.09;
        for (const y of [y0 + f / 2, y1 - f / 2]) this.rbox(w, f, 0.09, 0.03, m.clay, group, [cx, y, z + dir * 0.045]);
        for (const x of [x0 + f / 2, x1 - f / 2]) this.rbox(f, h, 0.09, 0.03, m.clay, group, [x, cy, z + dir * 0.045]);
      }
      this.rbox(w + 0.14, 0.07, 0.2, 0.025, m.clay, group, [cx, y0 - 0.035, z + dir * 0.1]);
    };

    // Terraced houses. The wall body stops 2 cm short of each party wall; the roof prism of the
    // first neighbour starts past our gable overhang so the two roofs never overlap.
    const cosA = Math.cos(ALPHA);
    const eaveLow = H - EAVE * Math.tan(ALPHA);
    const eaveTop = eaveLow + ROOF_T / cosA;
    const roofProfile = new THREE.Shape()
      .moveTo(-D / 2, H)
      .lineTo(D / 2, H)
      .lineTo(D / 2 + EAVE, eaveLow)
      .lineTo(D / 2 + EAVE, eaveTop)
      .lineTo(0, H + R + ROOF_T / cosA)
      .lineTo(-D / 2 - EAVE, eaveTop)
      .lineTo(-D / 2 - EAVE, eaveLow)
      .lineTo(-D / 2, H);
    for (const side of ["left", "right"] as const) {
      const sign = side === "left" ? -1 : 1;
      const m = materials(side);
      for (let i = 1; i <= 3; i++) {
        const group = new THREE.Group();
        const cx = sign * i * W;
        this.box(W - 0.04, H, D, m.clay, group, [cx, H / 2, 0]);
        // Roof prism along +x from its left end.
        let x0 = cx - W / 2;
        let x1 = cx + W / 2;
        if (i === 1) {
          if (side === "left") x1 -= GABLE + 0.01;
          else x0 += GABLE + 0.01;
        }
        if (i === 3) {
          if (side === "left") x0 -= GABLE;
          else x1 += GABLE;
        }
        // A row is built in one go: neighbours get the extra storey and lifted roof too.
        const upper = new THREE.Group();
        upper.position.y = H;
        group.add(upper);
        this.uppers.push(upper);
        this.box(W - 0.04, STOREY, D, m.clay, upper, [cx, STOREY / 2, 0]);
        addWindow(upper, m, cx - 2.45, cx + 0.45, 0.6, 2.2, D / 2, 1);
        addWindow(upper, m, cx + 1.2, cx + 2.3, 1.0, 2.1, D / 2, 1);
        addWindow(upper, m, cx - 2.0, cx - 0.4, 0.6, 2.1, -D / 2, -1, false);
        addWindow(upper, m, cx + 0.9, cx + 2.4, 0.6, 2.1, -D / 2, -1, false);
        const top = new THREE.Group();
        group.add(top);
        this.lifted.push(top);
        const pitched = new THREE.Group();
        top.add(pitched);
        const roof = this.mesh(new THREE.ExtrudeGeometry(roofProfile, { depth: x1 - x0, bevelEnabled: false }), m.roof, pitched);
        roof.rotation.y = Math.PI / 2;
        roof.position.x = x0;
        this.chimney(pitched, cx - 2.1, { wall: m.clay, roof: m.roof, trim: m.clay, door: m.clay });
        // Flat roof: a low parapet band in line with ours, shown instead when our roof is flat.
        const flat = new THREE.Group();
        flat.visible = false;
        top.add(flat);
        this.box(W - 0.04, PARAPET_H, D, m.clay, flat, [cx, H + PARAPET_H / 2, 0]);
        this.box(W - 0.04, 0.08, D + 0.12, m.roof, flat, [cx, H + PARAPET_H + 0.04, 0]);
        this.neighbourRoofs.push({ pitched, flat });

        // Same layout as our front and back facades (back is mirrored).
        const zf = D / 2;
        addWindow(group, m, cx - 2.45, cx + 0.45, 0.7, 2.45, zf, 1);
        addWindow(group, m, cx - 2.45, cx + 0.45, 3.3, 5.0, zf, 1);
        addWindow(group, m, cx + 1.2, cx + 2.3, 4.0, 4.9, zf, 1);
        this.rbox(0.94, 2.3, 0.08, 0.03, m.clay, group, [cx + 1.7, 1.15, zf + 0.04]);
        this.rbox(1.5, 0.12, 0.75, 0.05, m.clay, group, [cx + 1.7, 2.62, zf + 0.37]);
        addWindow(group, m, cx - 2.45, cx + 0.3, 0, 2.35, -zf, -1, false);
        addWindow(group, m, cx - 2.0, cx - 0.4, 3.4, 4.9, -zf, -1, false);
        addWindow(group, m, cx + 0.9, cx + 2.4, 3.4, 4.9, -zf, -1, false);

        // Garden: lawn plot (1 cm below ours, so the overlap never flickers), path and hedges.
        const px0 = cx + 1.15;
        const px1 = cx + 2.25;
        this.plot(group, cx - W / 2, cx + W / 2, -8, 11.49, -0.01, m.lawn, m.sand);
        this.paving(group, px0, px1, D / 2, 11.49, m.paver, 0.002);
        const inner = (x: number) => (i === 1 ? (side === "left" ? Math.min(x, -3.95) : Math.max(x, 3.95)) : x);
        this.hedgeBlock(group, inner(cx - W / 2 + 0.05), inner(px0 - 0.1), 10.85, 11.3, m.hedge);
        this.hedgeBlock(group, inner(px1 + 0.1), inner(cx + W / 2 - 0.05), 10.85, 11.3, m.hedge);
        this.hedgeBlock(group, inner(px0 - 0.55), inner(px0 - 0.1), 7.6, 10.85, m.hedge);
        this.scene.add(group);
      }
    }
  }

  private buildApartment() {
    const root = this.apartmentRoot;
    // The whole block is the user's home, so it takes the tenant house colour; bands and slabs use the trim shade.
    const concrete = this.look.trim;
    const bitumen = this.look.roof;
    const steel = new THREE.MeshStandardMaterial({ color: "#d9dcde", roughness: 0.5, metalness: 0.1 });
    const railGlass = new THREE.MeshPhysicalMaterial({
      color: "#c9d6dc",
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    // The user's own flat gets its own materials so only that balcony pulses on the first step.
    const myConcrete = this.highlight(0, (this.look.trim as THREE.MeshStandardMaterial).clone());
    const mySteel = this.highlight(0, (this.look.trim as THREE.MeshStandardMaterial).clone());

    // Front: entrance + window on the ground floor, window, balcony door and window on each floor above.
    const front: Opening[] = [
      { x0: -3.0, x1: -0.6, y0: 0.7, y1: 2.3, mullionX: [-1.8] },
      { x0: 1.2, x1: 2.4, y0: 0, y1: 2.45, door: true },
    ];
    const back: Opening[] = [];
    for (let f = 1; f < FLOORS; f++) {
      const y = f * FH;
      front.push(
        { x0: -3.0, x1: -0.6, y0: y + 0.9, y1: y + 2.4, mullionX: [-1.8] },
        { x0: 0.5, x1: 1.4, y0: y + 0.12, y1: y + 2.4 },
        { x0: 1.6, x1: 3.0, y0: y + 0.9, y1: y + 2.4 },
      );
    }
    for (let f = 0; f < FLOORS; f++) {
      const y = f * FH;
      back.push(
        { x0: -2.8, x1: -0.8, y0: y + 0.9, y1: y + 2.3, mullionX: [-1.8] },
        { x0: 0.6, x1: 2.8, y0: y + 0.9, y1: y + 2.3, mullionX: [1.7] },
      );
    }
    this.facade(front, AW, AH, root, this.look).position.z = D / 2;
    const backFacade = this.facade(back, AW, AH, root, this.look);
    backFacade.position.z = -D / 2;
    backFacade.rotation.y = Math.PI;
    this.sideWalls(AW, D, AH, 0, root, this.wall);

    // Concrete floor bands on front and back, typical for a post-war portiekflat.
    for (let f = 1; f < FLOORS; f++) {
      for (const z of [D / 2 + 0.03, -D / 2 - 0.03]) this.box(AW, 0.16, 0.06, f === MY_FLOOR && z > 0 ? myConcrete : concrete, root, [0, f * FH, z]);
    }

    // Flat roof: bitumen deck inside a parapet with concrete coping, plus a stair/lift housing.
    const deck = this.box(AW - 2 * T, 0.3, D - 2 * T, bitumen, root, [0, AH - PARAPET - 0.15, 0]);
    deck.castShadow = false;
    const cope = 0.42;
    for (const z of [D / 2 - cope / 2 + 0.06, -D / 2 + cope / 2 - 0.06]) this.box(AW + 0.12, 0.08, cope, concrete, root, [0, AH + 0.04, z]);
    for (const x of [AW / 2 - cope / 2 + 0.06, -AW / 2 + cope / 2 - 0.06]) this.box(cope, 0.08, D, concrete, root, [x, AH + 0.04, 0]);
    const roofTop = AH - PARAPET;
    this.box(2.2, 2.3, 2.6, this.wall, root, [-1.9, roofTop + 1.15, -1.6]);
    this.box(2.4, 0.12, 2.8, concrete, root, [-1.9, roofTop + 2.36, -1.6]);
    this.box(0.8, 1.9, 0.06, this.frameMat, root, [-1.6, roofTop + 0.95, -0.27]);
    for (const [x, z] of [
      [1.6, -2],
      [2.3, 1.2],
    ]) {
      const pipe = this.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 12), steel, root);
      pipe.position.set(x, roofTop + 0.45, z);
    }

    // Balconies with glass railings on every floor above the ground floor.
    const depth = 1.3;
    const x0 = 0.3;
    const x1 = 3.2;
    const bw = x1 - x0;
    const cx = (x0 + x1) / 2;
    for (let f = 1; f < FLOORS; f++) {
      const mine = f === MY_FLOOR;
      const y = f * FH;
      const z0 = D / 2;
      const slabMat = mine ? myConcrete : concrete;
      const railMat = mine ? mySteel : steel;
      this.box(bw, 0.18, depth, slabMat, root, [cx, y + 0.01, z0 + depth / 2]);
      // Glass panels: front and two sides.
      const panes = [this.box(bw - 0.1, 0.9, 0.02, railGlass, root, [cx, y + 0.6, z0 + depth - 0.05])];
      for (const x of [x0 + 0.05, x1 - 0.05]) panes.push(this.box(0.02, 0.9, depth - 0.1, railGlass, root, [x, y + 0.6, z0 + depth / 2]));
      for (const pane of panes) pane.castShadow = false;
      // Steel top rail and posts.
      this.box(bw, 0.05, 0.06, railMat, root, [cx, y + 1.07, z0 + depth - 0.05]);
      for (const x of [x0 + 0.05, x1 - 0.05]) {
        this.box(0.06, 0.05, depth, railMat, root, [x, y + 1.07, z0 + depth / 2]);
        this.box(0.05, 0.98, 0.05, railMat, root, [x, y + 0.59, z0 + depth - 0.05]);
      }
    }

    // Canopy over the entrance and a row of letterboxes beside it.
    this.box(1.8, 0.12, 1.1, concrete, root, [1.8, 2.75, D / 2 + 0.55]);
    this.box(0.5, 0.7, 0.1, steel, root, [2.95, 1.2, D / 2 + 0.05]);
  }

  private buildSolar() {
    const cellMap = solarCellTexture();
    cellMap.wrapS = cellMap.wrapT = THREE.ClampToEdgeWrapping;
    const cells = this.highlight(
      4,
      new THREE.MeshPhysicalMaterial({ map: cellMap, roughness: 0.25, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.1 }),
    );
    const alu = new THREE.MeshStandardMaterial({ color: "#eef1f4", roughness: 0.4, metalness: 0.2 });
    const geometry = new THREE.BoxGeometry(PANEL_W, 0.045, PANEL_H);
    const materials = [alu, alu, cells, alu, alu, alu];

    for (const side of [1, -1]) {
      const { slab } = this.roofSlab(side);
      const anchor = new THREE.Group();
      anchor.position.copy(slab.position);
      anchor.rotation.copy(slab.rotation);
      this.pitchedRoof.add(anchor);
      // Slab-local z runs from ridge to eave for the front slab, the other way for the back.
      const ridgeEnd = -side * (ROOF_LEN / 2);
      for (let r = 0; r < PANEL_ROWS; r++) {
        for (let c = 0; c < PANEL_COLS; c++) {
          const panel = this.mesh(geometry, materials, anchor);
          const along = 0.35 + PANEL_H / 2 + r * (PANEL_H + 0.03);
          panel.position.set((c - (PANEL_COLS - 1) / 2) * (PANEL_W + 0.03), ROOF_T / 2 + 0.07, ridgeEnd + side * along);
          this.pop(panel, this.panelPops).lift = 2.5;
        }
      }
    }

    // Flat roof: rows tilted south on low frames, front row first so the first panels face the camera.
    const frame = new THREE.MeshStandardMaterial({ color: "#d9dcde", roughness: 0.5, metalness: 0.2 });
    const z0 = D / 2 - T - 0.2 - PANEL_H / 2;
    for (let r = 0; r < FLAT_ROWS; r++) {
      for (let c = 0; c < PANEL_COLS; c++) {
        const mount = new THREE.Group();
        mount.position.set((c - (PANEL_COLS - 1) / 2) * (PANEL_W + 0.02), H + 0.3, z0 - r * FLAT_ROW_PITCH);
        const panel = this.mesh(geometry, materials, mount);
        panel.rotation.x = FLAT_TILT;
        this.box(PANEL_W - 0.2, 0.22, 0.05, frame, mount, [0, -0.08, -PANEL_H / 2 + 0.08]);
        this.flatRoof.add(mount);
        this.pop(mount, this.flatPanelPops).lift = 2.5;
      }
    }
  }

  /** Ground-floor slab that slides out from under the house while the floor is being edited. */
  private buildFloorSlab() {
    const material = new THREE.MeshStandardMaterial({ color: this.accent, roughness: 0.6 });
    const slab = this.box(W + 0.5, 0.16, D + 0.5, material, this.houseRoot, [0, 0.09, 0]);
    slab.castShadow = false;
    this.floorSlabPop = this.pop(slab);
  }

  private buildBattery() {
    const body = this.highlight(4, new THREE.MeshStandardMaterial({ color: "#f1f1ed", roughness: 0.35 }));
    const led = new THREE.MeshStandardMaterial({ color: this.accent, emissive: this.accent.clone().multiplyScalar(0.8), emissiveIntensity: 1.2 });
    for (let i = 0; i < 3; i++) {
      const module = new THREE.Group();
      this.rbox(0.7, 0.44, 0.2, 0.05, body, module, [0, 0, 0]);
      this.box(0.34, 0.025, 0.01, led, module, [0, 0.12, 0.105]);
      module.position.set(-1.0, 0.75 + i * 0.48, 0.11);
      this.backFacade.add(module);
      this.pop(module, this.batteryPops);
    }
  }

  private buildEv() {
    // Car: low-poly hatchback, length along local x, nose (+x) towards the house.
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: this.colors.brand, roughness: 0.3, metalness: 0.5, clearcoat: 1 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#1d2329", roughness: 0.08, metalness: 0.2, envMapIntensity: 1.5 });
    const tyre = new THREE.MeshStandardMaterial({ color: "#191a1b", roughness: 0.9 });
    const rim = new THREE.MeshStandardMaterial({ color: "#c7cbd0", roughness: 0.3, metalness: 0.9 });
    const lamp = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fff6dd", emissiveIntensity: 0.6 });
    const tail = new THREE.MeshStandardMaterial({ color: "#b3261e", emissive: "#b3261e", emissiveIntensity: 0.4 });

    const extrude = (points: [number, number][], depth: number, material: THREE.Material) => {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 3,
      });
      geometry.translate(0, 0, -depth / 2);
      return this.mesh(geometry, material, car);
    };
    extrude(
      [
        [-2.1, 0.32],
        [2.1, 0.32],
        [2.15, 0.62],
        [1.95, 0.84],
        [0.9, 0.96],
        [-1.95, 0.98],
        [-2.15, 0.8],
      ],
      1.7,
      paint,
    );
    extrude(
      [
        [0.92, 0.95],
        [0.3, 1.38],
        [-1.25, 1.38],
        [-1.9, 0.97],
      ],
      1.56,
      glass,
    );
    this.box(1.5, 0.06, 1.62, paint, car, [-0.48, 1.45, 0]);
    for (const x of [1.32, -1.32]) {
      for (const z of [0.82, -0.82]) {
        const wheel = this.mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24), tyre, car);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, 0.34, z);
        const hub = this.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 16), rim, car);
        hub.rotation.x = Math.PI / 2;
        hub.position.copy(wheel.position);
      }
    }
    for (const z of [0.6, -0.6]) {
      this.box(0.05, 0.1, 0.36, lamp, car, [2.18, 0.68, z]);
      this.box(0.05, 0.1, 0.36, tail, car, [-2.18, 0.82, z]);
    }
    car.rotation.y = Math.PI / 2;
    car.position.set(-1.9, 0, 7.75);
    this.scene.add(car);
    this.carPop = this.pop(car);

    // Wall box on the front facade, left of the window.
    const charger = new THREE.Group();
    const chargerBody = this.highlight(4, new THREE.MeshStandardMaterial({ color: "#f3f3ef", roughness: 0.3 }));
    const ring = new THREE.MeshStandardMaterial({ color: this.accent, emissive: this.accent.clone().multiplyScalar(0.8), emissiveIntensity: 1.4 });
    this.rbox(0.3, 0.42, 0.14, 0.04, chargerBody, charger, [0, 0, 0]);
    const light = this.mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24), ring, charger);
    light.position.set(0, 0.06, 0.075);
    charger.position.set(-2.72, 1.25, D / 2 + 0.07);
    this.houseRoot.add(charger);
    this.chargerPop = this.pop(charger);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.72, 1.04, D / 2 + 0.1),
      new THREE.Vector3(-2.8, 0.25, D / 2 + 0.4),
      new THREE.Vector3(-2.65, 0.06, D / 2 + 1.0),
      new THREE.Vector3(-2.6, 0.45, 5.62),
      new THREE.Vector3(-2.55, 0.7, 5.75),
    ]);
    const cable = this.mesh(new THREE.TubeGeometry(curve, 48, 0.025, 8), new THREE.MeshStandardMaterial({ color: "#1f2124", roughness: 0.6 }), this.houseRoot);
    this.cablePop = this.pop(cable);
  }

  private buildHeatPumps() {
    const casing = this.highlight(4, new THREE.MeshStandardMaterial({ color: "#e6e6e1", roughness: 0.45 }));
    const dark = new THREE.MeshStandardMaterial({ color: "#4b5157", roughness: 0.8 });
    const grille = new THREE.MeshStandardMaterial({ color: "#c3c8cc", roughness: 0.5, metalness: 0.3 });

    const unit = (fans: number) => {
      const group = new THREE.Group();
      const h = 0.18 + fans * 0.62;
      this.rbox(1.05, h, 0.42, 0.06, casing, group, [0, 0.12 + h / 2, 0]);
      for (const x of [-0.4, 0.4]) this.box(0.08, 0.12, 0.42, dark, group, [x, 0.06, 0]);
      for (let i = 0; i < fans; i++) {
        const y = 0.12 + 0.09 + 0.31 + i * 0.62;
        const hole = this.mesh(new THREE.CircleGeometry(0.26, 32), dark, group);
        hole.position.set(-0.1, y, 0.212);
        const fan = new THREE.Group();
        for (let b = 0; b < 3; b++) {
          const blade = this.mesh(new THREE.BoxGeometry(0.42, 0.08, 0.01), grille, fan);
          blade.rotation.z = (b * Math.PI * 2) / 3;
        }
        fan.position.set(-0.1, y, 0.22);
        group.add(fan);
        this.fans.push(fan);
        for (const r of [0.12, 0.26]) {
          const ring = this.mesh(new THREE.TorusGeometry(r, 0.008, 6, 40), grille, group);
          ring.position.set(-0.1, y, 0.232);
        }
        this.box(0.16, 0.36, 0.01, dark, group, [0.36, y, 0.215]);
      }
      // Back facade local x is mirrored: x = -2.3 lands at world x = 2.3.
      group.position.set(-2.3, 0, 0.32);
      this.backFacade.add(group);
      return group;
    };
    this.hybridPop = this.pop(unit(1));
    this.fullPop = this.pop(unit(2));
  }
}
