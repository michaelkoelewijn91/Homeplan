import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import type { HomePlanInput } from "~/forms/home-plan";
import { brickTexture, grassTexture, paverTexture, roofTexture, solarCellTexture } from "./textures";

export type HouseState = Pick<HomePlanInput, "type" | "solarOn" | "panels" | "battery" | "ev" | "home" | "hp">;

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

const PANEL_W = 1.72;
const PANEL_H = 1.13;
const PANEL_COLS = 3;
const PANEL_ROWS = 4;

/** Tenant colours used in the scene; everything else is neutral. */
export type SceneColors = { accent: string; brand: string };

type Vec = [number, number, number];
type Preset = { pos: Vec; target: Vec; orbit?: boolean };

/** Camera framing per planner step (same order as `steps`). */
const presets: Preset[] = [
  { pos: [-13, 8.5, 16], target: [0, 3, 1.5] }, // Woning
  { pos: [-2.5, 3.6, 15.5], target: [0, 2.9, 3] }, // Verbruik
  { pos: [-3, 14.5, 13], target: [0, 6.9, 2] }, // Zonnepanelen
  { pos: [3.6, 2.3, -8.8], target: [1, 1.2, -4] }, // Batterij
  { pos: [6.3, 2.6, -8.4], target: [2.3, 0.7, -4.3] }, // Warmtepomp
  { pos: [-8.8, 3.8, 12.8], target: [-1.8, 1, 6] }, // Laadpaal
  { pos: [14, 10, 15], target: [0, 3, 1.5], orbit: true }, // Overzicht
];

/** Overrides for the twee-onder-een-kap, framing both halves under the shared roof. */
const semiPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-11, 10, 21], target: [3, 3.2, 1.5] },
  6: { pos: [20, 12, 19], target: [3, 3, 1.5], orbit: true },
};

/** Overrides for the detached house, framing the garage and the wider plot. */
const detachedPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-12, 9.5, 19.5], target: [1.9, 3, 1] },
  6: { pos: [21, 12, 18], target: [1.9, 3, 0], orbit: true },
};

/** Overrides for the taller apartment block. */
const apartmentPresets: Partial<Record<number, Preset>> = {
  0: { pos: [-19, 12.5, 24], target: [0, 5.4, 1.5] },
  1: { pos: [-3, 8.2, 17], target: [0, 6.8, 3] },
  6: { pos: [20, 14, 21], target: [0, 5.4, 1.5], orbit: true },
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
type Pop = { obj: THREE.Object3D; target: number; value: number; full: THREE.Vector3 };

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
  private tween: { fromPos: THREE.Vector3; fromTarget: THREE.Vector3; t: number; duration: number } | null = null;

  private pops: Pop[] = [];
  private panelPops: Pop[] = [];
  private batteryPops: Pop[] = [];
  private carPop!: Pop;
  private chargerPop!: Pop;
  private cablePop!: Pop;
  private hybridPop!: Pop;
  private fullPop!: Pop;
  /** Ghost neighbours that fade in and out; `target` is 0 or 1. */
  private ghosts: { material: THREE.MeshStandardMaterial; target: number; side: "left" | "right"; apartment: boolean }[] = [];
  private houseRoot = new THREE.Group();
  private apartmentRoot = new THREE.Group();
  private twinRoot = new THREE.Group();
  private twinPop!: Pop;
  private detachedRoot = new THREE.Group();
  private detachedPop!: Pop;
  private housePop!: Pop;
  private apartmentPop!: Pop;
  private variant: "house" | "semi" | "detached" | "apartment" = "house";
  private brick!: THREE.MeshStandardMaterial;
  private frameMat!: THREE.MeshStandardMaterial;
  private sill!: THREE.MeshStandardMaterial;
  private wood!: THREE.MeshStandardMaterial;
  private glass!: THREE.MeshPhysicalMaterial;
  private fans: THREE.Object3D[] = [];
  /** Materials that pulse in the tenant accent colour while their step is active. */
  private highlights: Record<number, THREE.MeshStandardMaterial[]> = {};

  private accent: THREE.Color;

  constructor(
    private container: HTMLElement,
    private colors: SceneColors,
  ) {
    this.accent = new THREE.Color(colors.accent);
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "pan-y";
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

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
    this.buildGround();
    this.buildMaterials();
    this.backFacade = this.buildHouse();
    this.buildTwin();
    this.buildDetached();
    this.buildApartment();
    this.buildNeighbours();
    this.buildSolar();
    this.buildBattery();
    this.buildEv();
    this.buildHeatPumps();
    this.housePop = this.pop(this.houseRoot);
    this.apartmentPop = this.pop(this.apartmentRoot);
    this.twinPop = this.pop(this.twinRoot);
    this.detachedPop = this.pop(this.detachedRoot);
    this.housePop.target = this.housePop.value = 1;
    this.houseRoot.visible = true;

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

  setState(state: HouseState) {
    const panels = state.solarOn ? state.panels : 0;
    this.panelPops.forEach((pop, i) => (pop.target = i < panels ? 1 : 0));
    const modules = state.battery / 5;
    this.batteryPops.forEach((pop, i) => (pop.target = i < modules ? 1 : 0));
    this.carPop.target = state.ev && state.type !== "apartment" ? 1 : 0;
    this.chargerPop.target = state.ev && state.home > 0 ? 1 : 0;
    this.cablePop.target = state.ev && state.home > 0 ? 1 : 0;
    this.hybridPop.target = state.hp === "hybrid" ? 1 : 0;
    this.fullPop.target = state.hp === "full" ? 1 : 0;
    const apartment = state.type === "apartment";
    const both = state.type === "terraced" || apartment;
    const semi = state.type === "semi";
    const one = state.type === "corner";
    for (const ghost of this.ghosts) {
      const present = ghost.side === "left" ? both : both || one;
      ghost.target = present && ghost.apartment === apartment ? 1 : 0;
    }
    this.housePop.target = apartment ? 0 : 1;
    this.apartmentPop.target = apartment ? 1 : 0;
    const detached = state.type === "detached";
    this.twinPop.target = semi ? 1 : 0;
    this.detachedPop.target = detached ? 1 : 0;
    const variant = apartment ? "apartment" : semi ? "semi" : detached ? "detached" : "house";
    if (variant !== this.variant) {
      const reframe = this.preset(this.step);
      this.variant = variant;
      // The block is taller / the semi is wider, so re-frame the current step if its preset changed.
      if (this.preset(this.step) !== reframe) this.applyPreset(this.step, this.reducedMotion);
    }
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
    return overrides[step] ?? presets[step];
  }

  private presetPosition(step: number) {
    const preset = this.preset(step);
    const target = new THREE.Vector3(...preset.target);
    const offset = new THREE.Vector3(...preset.pos).sub(target);
    offset.multiplyScalar(Math.max(1, 1.7 / this.aspect));
    return { pos: target.clone().add(offset), target };
  }

  private applyPreset(step: number, instant: boolean) {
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
      duration: 1.6,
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
      // Arc a little upwards mid-flight so the camera never cuts through the house.
      const lift = Math.sin(k * Math.PI) * 3;
      this.camera.position.lerpVectors(this.tween.fromPos, pos, k).y += lift;
      this.controls.target.lerpVectors(this.tween.fromTarget, target, k);
      if (this.tween.t >= 1) this.tween = null;
    }
    this.controls.update(dt);

    const ease = 1 - Math.exp(-dt * 9);
    for (const pop of this.pops) {
      pop.value += (pop.target - pop.value) * ease;
      if (Math.abs(pop.target - pop.value) < 0.001) pop.value = pop.target;
      pop.obj.visible = pop.value > 0.001;
      pop.obj.scale.copy(pop.full).multiplyScalar(Math.max(pop.value, 0.0001));
    }

    for (const { material, target } of this.ghosts) {
      material.opacity += (target * 0.5 - material.opacity) * ease;
      material.visible = material.opacity > 0.01;
    }

    // Lights go on inside while the usage step is active.
    const glow = this.step === 1 ? 1.1 : 0;
    this.glass.emissiveIntensity += (glow - this.glass.emissiveIntensity) * ease;

    const pulse = 0.09 + 0.09 * Math.sin(time * 3.2);
    for (const [step, materials] of Object.entries(this.highlights)) {
      const active = Number(step) === this.step;
      for (const material of materials) {
        material.emissive.copy(this.accent);
        material.emissiveIntensity += ((active ? pulse : 0) - material.emissiveIntensity) * ease;
      }
    }

    for (const fan of this.fans) fan.rotation.z -= dt * 9;

    this.renderer.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------------- helpers

  private pop(obj: THREE.Object3D, list?: Pop[]) {
    const pop: Pop = { obj, target: 0, value: 0, full: obj.scale.clone() };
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

  private highlight(step: number, material: THREE.MeshStandardMaterial) {
    (this.highlights[step] ??= []).push(material);
    return material;
  }

  // ---------------------------------------------------------------- scene

  private buildLights() {
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#b9ad94", 1.1));
    const sun = new THREE.DirectionalLight("#fff3e0", 2.6);
    sun.position.set(9, 16, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
  }

  private buildGround() {
    const plotW = 7.8;
    const z0 = -8;
    const z1 = 11.5;
    const grassMap = grassTexture();
    grassMap.repeat.set(plotW / 2, (z1 - z0) / 2);
    const soil = new THREE.MeshStandardMaterial({ color: "#5b3b26", roughness: 1 });
    const grass = new THREE.MeshStandardMaterial({ map: grassMap, roughness: 1 });
    const plot = this.box(plotW, 0.35, z1 - z0, [soil, soil, grass, soil, soil, soil], this.scene, [0, -0.175, (z0 + z1) / 2]);
    plot.castShadow = true;

    // Soft contact shadow below the floating plot.
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.12 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -0.36;
    catcher.receiveShadow = true;
    this.scene.add(catcher);

    const paving = (x0: number, x1: number, za: number, zb: number) => {
      const map = paverTexture();
      map.repeat.set(x1 - x0, zb - za);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, zb - za), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x0 + x1) / 2, 0.012, (za + zb) / 2);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    paving(-3.7, -0.3, D / 2, z1); // driveway
    paving(1.15, 2.25, D / 2, z1); // path to the front door
    paving(-W / 2, W / 2, -D / 2 - 2.2, -D / 2); // back terrace
  }

  private buildMaterials() {
    this.brick = new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.95 });
    this.frameMat = new THREE.MeshStandardMaterial({ color: "#f4f3ee", roughness: 0.5 });
    this.sill = new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.7 });
    this.wood = new THREE.MeshStandardMaterial({ color: "#9a5a32", roughness: 0.6 });
    this.glass = new THREE.MeshPhysicalMaterial({
      color: "#aab9c2",
      roughness: 0.06,
      metalness: 0.1,
      envMapIntensity: 1.6,
      emissive: new THREE.Color("#ffcf8a"),
      emissiveIntensity: 0,
    });
  }

  /** Brick wall with openings, frames and glass. Built facing +z, outer face at local z = 0. */
  private facade(openings: Opening[], width: number, height: number, parent: THREE.Object3D) {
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
    const wall = this.mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }), this.brick, group);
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
        this.box(w - 2 * f, h - f, 0.06, this.wood, group, [cx, cy - f / 2, -0.13]);
        this.box(w - 2 * f - 0.3, h * 0.5, 0.07, this.glass, group, [cx, cy + h * 0.12, -0.125]);
        this.box(0.04, 0.22, 0.06, this.sill, group, [o.x0 + f + 0.08, cy - 0.1, -0.08]);
        continue;
      }
      bar(w, f, cx, o.y0 + f / 2);
      for (const x of o.mullionX ?? []) bar(f * 0.8, h, x, cy);
      for (const y of o.transomY ?? []) bar(w, f * 0.8, cx, y);
      const pane = this.mesh(new THREE.PlaneGeometry(w, h), this.glass, group);
      pane.position.set(cx, cy, -0.16);
      this.box(w + 0.14, 0.06, 0.22, this.sill, group, [cx, o.y0 - 0.03, 0.02]);
    }
    parent.add(group);
    return group;
  }

  /** Side walls between front and back facades, with a gable on top when `ridge > 0`. */
  private sideWalls(width: number, depth: number, height: number, ridge: number, parent: THREE.Object3D) {
    const a = depth / 2 - T;
    const shape = new THREE.Shape().moveTo(-a, 0).lineTo(a, 0).lineTo(a, height);
    if (ridge > 0) shape.lineTo(depth / 2, height).lineTo(0, height + ridge).lineTo(-depth / 2, height);
    shape.lineTo(-a, height).lineTo(-a, 0);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
    for (const x of [-width / 2, width / 2 - T]) {
      const side = this.mesh(geometry, this.brick, parent);
      side.rotation.y = Math.PI / 2;
      side.position.x = x;
    }
  }

  /**
   * Builds the gabled house into `house` and returns its back facade.
   * The roof spans `x ∈ [roofX0, roofX1]` so an attached twin can share one continuous roof.
   */
  private buildHouse(house: THREE.Object3D = this.houseRoot, roofX0 = -ROOF_W / 2, roofX1 = ROOF_W / 2) {
    const facade = (openings: Opening[]) => this.facade(openings, W, H, house);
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

    // Side walls with the gable triangle; they sit between the front and back walls.
    this.sideWalls(W, D, H, R, house);

    // Roof: two tiled slabs, ridge cap, gutters and a vent pipe.
    const tilesMap = roofTexture();
    tilesMap.repeat.set(roofW, ROOF_LEN);
    const tiles = new THREE.MeshStandardMaterial({ map: tilesMap, bumpMap: tilesMap, bumpScale: 2, roughness: 0.85 });
    const trim = new THREE.MeshStandardMaterial({ color: "#2c2d30", roughness: 0.8 });
    const gutter = new THREE.MeshStandardMaterial({ color: "#d9d8d4", roughness: 0.4, metalness: 0.3 });
    for (const side of [1, -1]) {
      const { slab, eave } = this.roofSlab(side);
      const roof = this.mesh(new THREE.BoxGeometry(roofW, ROOF_T, ROOF_LEN), [trim, trim, tiles, trim, trim, trim], house);
      roof.position.copy(slab.position).x = roofCx;
      roof.rotation.copy(slab.rotation);
      this.box(roofW, 0.13, 0.15, gutter, house, [roofCx, eave.y - 0.06, eave.z + side * 0.06]);
    }
    const ridge = this.mesh(new THREE.CylinderGeometry(0.13, 0.13, roofW, 12), trim, house);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(roofCx, H + R + ROOF_T / Math.cos(ALPHA) - 0.02, 0);

    const pipe = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 12), trim, house);
    const ventOnSlope = this.roofPoint(-1, -2, 0.9);
    pipe.position.copy(ventOnSlope).y += 0.3;
    return back;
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
    this.buildHouse(mirror, -ROOF_W / 2, W / 2 - GABLE);

    // Ground in root coords (world x - W): plot strip right of ours, plus mirrored paving.
    const plotX0 = 3.9 - W;
    const plotX1 = 9.9 - W;
    const z0 = -8;
    const z1 = 11.5;
    const grassMap = grassTexture();
    grassMap.repeat.set((plotX1 - plotX0) / 2, (z1 - z0) / 2);
    const soil = new THREE.MeshStandardMaterial({ color: "#5b3b26", roughness: 1 });
    const grass = new THREE.MeshStandardMaterial({ map: grassMap, roughness: 1 });
    this.box(plotX1 - plotX0, 0.35, z1 - z0, [soil, soil, grass, soil, soil, soil], root, [(plotX0 + plotX1) / 2, -0.175, (z0 + z1) / 2]);
    const paving = (x0: number, x1: number, za: number, zb: number) => {
      const map = paverTexture();
      map.repeat.set(x1 - x0, zb - za);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, zb - za), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x0 + x1) / 2, 0.012, (za + zb) / 2);
      mesh.receiveShadow = true;
      root.add(mesh);
    };
    paving(0.3, 3.7, D / 2, z1); // driveway on the free side
    paving(-2.25, -1.15, D / 2, z1); // path to the front door, next to ours
    paving(-W / 2, W / 2, -D / 2 - 2.2, -D / 2); // back terrace

    // Low hedge on the party line, behind both terraces.
    const hedge = new THREE.MeshStandardMaterial({ color: "#3f5f34", roughness: 1 });
    this.box(0.45, 0.8, 1.7, hedge, root, [-W / 2, 0.4, -D / 2 - 2.2 - 0.9]);
  }

  /**
   * Vrijstaand: windows in the free left gable, a flat-roofed brick garage on the right with its
   * own paving, a wider plot with hedges around the sides and back, and a tree in the back garden.
   */
  private buildDetached() {
    const root = this.detachedRoot;
    const hedge = new THREE.MeshStandardMaterial({ color: "#3f5f34", roughness: 1 });
    const trim = new THREE.MeshStandardMaterial({ color: "#2c2d30", roughness: 0.8 });

    // Windows on the free left gable (outer face at x = -W/2).
    const gable = new THREE.Group();
    gable.rotation.y = -Math.PI / 2; // local x → world +z, local +z (outward) → world -x
    gable.position.x = -W / 2;
    root.add(gable);
    const sideWindow = (x0: number, x1: number, y0: number, y1: number, mullionX: number[] = []) => {
      const w = x1 - x0;
      const h = y1 - y0;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const f = 0.08;
      const bar = (bw: number, bh: number, x: number, y: number) => this.box(bw, bh, 0.06, this.frameMat, gable, [x, y, 0.03]);
      const pane = this.mesh(new THREE.PlaneGeometry(w, h), this.glass, gable);
      pane.position.set(cx, cy, 0.008);
      bar(w, f, cx, y1 - f / 2);
      bar(w, f, cx, y0 + f / 2);
      bar(f, h, x0 + f / 2, cy);
      bar(f, h, x1 - f / 2, cy);
      for (const x of mullionX) bar(f * 0.8, h, x, cy);
      this.box(w + 0.14, 0.06, 0.2, this.sill, gable, [cx, y0 - 0.03, 0.1]);
    };
    sideWindow(-1.6, 0.8, 0.8, 2.35, [-0.4]);
    sideWindow(-1.3, 0.5, 3.35, 4.85, [-0.4]);
    sideWindow(-0.45, 0.45, 6.3, 7.2);

    // Garage: brick block extruded up from its footprint so the brick UVs stay in metres.
    const gx0 = 3.5;
    const gx1 = 6.7;
    const gz0 = -1.6;
    const gz1 = D / 2;
    const gh = 2.75;
    const footprint = new THREE.Shape().moveTo(gx0, -gz1).lineTo(gx1, -gz1).lineTo(gx1, -gz0).lineTo(gx0, -gz0).lineTo(gx0, -gz1);
    const garage = this.mesh(new THREE.ExtrudeGeometry(footprint, { depth: gh, bevelEnabled: false }), this.brick, root);
    garage.rotation.x = -Math.PI / 2; // shape (x, y) → world (x, -y), extrusion → up
    const gcx = (gx0 + gx1) / 2;
    this.box(gx1 - gx0 + 0.24, 0.24, gz1 - gz0 + 0.24, trim, root, [gcx, gh + 0.12, (gz0 + gz1) / 2]);
    // Sectional door with horizontal panels.
    const doorW = 2.5;
    const doorH = 2.2;
    this.box(doorW + 0.16, doorH + 0.08, 0.04, this.frameMat, root, [gcx, (doorH + 0.08) / 2, gz1 + 0.02]);
    const doorMat = new THREE.MeshStandardMaterial({ color: "#5d6266", roughness: 0.5, metalness: 0.3 });
    this.box(doorW, doorH, 0.04, doorMat, root, [gcx, doorH / 2, gz1 + 0.04]);
    for (let i = 1; i < 4; i++) this.box(doorW, 0.025, 0.02, trim, root, [gcx, (i * doorH) / 4, gz1 + 0.07]);
    const lamp = new THREE.MeshStandardMaterial({ color: "#fff6dd", emissive: "#fff1c9", emissiveIntensity: 0.5 });
    this.box(0.14, 0.22, 0.1, lamp, root, [gx1 - 0.18, 2.45, gz1 + 0.05]);

    // Wider plot to the right, paving in front of the garage.
    const plotX0 = 3.9;
    const plotX1 = 7.7;
    const z0 = -8;
    const z1 = 11.5;
    const grassMap = grassTexture();
    grassMap.repeat.set((plotX1 - plotX0) / 2, (z1 - z0) / 2);
    const soil = new THREE.MeshStandardMaterial({ color: "#5b3b26", roughness: 1 });
    const grass = new THREE.MeshStandardMaterial({ map: grassMap, roughness: 1 });
    this.box(plotX1 - plotX0, 0.35, z1 - z0, [soil, soil, grass, soil, soil, soil], root, [(plotX0 + plotX1) / 2, -0.175, (z0 + z1) / 2]);
    const map = paverTexture();
    map.repeat.set(gx1 - gx0, z1 - gz1);
    const paving = this.mesh(new THREE.PlaneGeometry(gx1 - gx0, z1 - gz1), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), root);
    paving.rotation.x = -Math.PI / 2;
    paving.position.set(gcx, 0.012, (gz1 + z1) / 2);
    paving.castShadow = false;

    // Hedges along the sides (house depth and back garden) and across the back.
    const hh = 1.1;
    const ht = 0.5;
    const sideLen = gz1 - z0;
    this.box(ht, hh, sideLen, hedge, root, [-3.9 + ht / 2, hh / 2, (z0 + gz1) / 2]);
    this.box(ht, hh, sideLen, hedge, root, [plotX1 - ht / 2, hh / 2, (z0 + gz1) / 2]);
    this.box(plotX1 + 3.9 - 2 * ht, hh, ht, hedge, root, [(plotX1 - 3.9) / 2, hh / 2, z0 + ht / 2]);

    // Tree in the back garden.
    const bark = new THREE.MeshStandardMaterial({ color: "#5a4030", roughness: 1 });
    const leaves = new THREE.MeshStandardMaterial({ color: "#4f7a3a", roughness: 0.9, flatShading: true });
    const trunk = this.mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 10), bark, root);
    trunk.position.set(-2.2, 1.3, -6.6);
    for (const [x, y, z, r] of [
      [-2.2, 3.4, -6.6, 1.25],
      [-1.6, 3.0, -6.3, 0.85],
      [-2.7, 2.9, -6.9, 0.8],
    ]) {
      const crown = this.mesh(new THREE.IcosahedronGeometry(r, 1), leaves, root);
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

  /** A point on top of a roof slab, `along` metres down from the ridge. */
  private roofPoint(side: number, x: number, along: number) {
    const { down, normal } = this.roofSlab(side);
    return new THREE.Vector3(x, H + R, 0).addScaledVector(down, along).addScaledVector(normal, ROOF_T);
  }

  private buildNeighbours() {
    const profile = new THREE.Shape()
      .moveTo(-D / 2, 0)
      .lineTo(D / 2, 0)
      .lineTo(D / 2, H)
      .lineTo(0, H + R)
      .lineTo(-D / 2, H)
      .lineTo(-D / 2, 0);
    const geometry = new THREE.ExtrudeGeometry(profile, { depth: W - 0.04, bevelEnabled: false });
    const block = new THREE.BoxGeometry(AW - 0.04, AH, D);
    const ghost = (side: "left" | "right", apartment: boolean) => {
      const material = new THREE.MeshStandardMaterial({ color: "#e7e3da", transparent: true, opacity: 0, depthWrite: false, roughness: 1 });
      material.visible = false;
      this.ghosts.push({ material, target: 0, side, apartment });
      return material;
    };
    for (const side of ["left", "right"] as const) {
      const sign = side === "left" ? -1 : 1;
      const house = new THREE.Mesh(geometry, ghost(side, false));
      house.rotation.y = Math.PI / 2;
      house.position.x = side === "left" ? -W / 2 - W + 0.02 : W / 2 + 0.02;
      const flat = new THREE.Mesh(block, ghost(side, true));
      flat.position.set(sign * AW, AH / 2, 0);
      this.scene.add(house, flat);
    }
  }

  private buildApartment() {
    const root = this.apartmentRoot;
    const concrete = new THREE.MeshStandardMaterial({ color: "#d6d3cc", roughness: 0.85 });
    const bitumen = new THREE.MeshStandardMaterial({ color: "#3a3b3e", roughness: 0.95 });
    const steel = new THREE.MeshStandardMaterial({ color: "#3b3e42", roughness: 0.4, metalness: 0.7 });
    const railGlass = new THREE.MeshPhysicalMaterial({
      color: "#c9d6dc",
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    // The user's own flat gets its own materials so only that balcony pulses on the first step.
    const myConcrete = this.highlight(0, concrete.clone());
    const mySteel = this.highlight(0, steel.clone());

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
    this.facade(front, AW, AH, root).position.z = D / 2;
    const backFacade = this.facade(back, AW, AH, root);
    backFacade.position.z = -D / 2;
    backFacade.rotation.y = Math.PI;
    this.sideWalls(AW, D, AH, 0, root);

    // Concrete floor bands on front and back, typical for a post-war portiekflat.
    for (let f = 1; f < FLOORS; f++) {
      for (const z of [D / 2 + 0.03, -D / 2 - 0.03]) this.box(AW, 0.16, 0.06, concrete, root, [0, f * FH, z]);
    }

    // Flat roof: bitumen deck inside a parapet with concrete coping, plus a stair/lift housing.
    const deck = this.box(AW - 2 * T, 0.3, D - 2 * T, bitumen, root, [0, AH - PARAPET - 0.15, 0]);
    deck.castShadow = false;
    const cope = 0.42;
    for (const z of [D / 2 - cope / 2 + 0.06, -D / 2 + cope / 2 - 0.06]) this.box(AW + 0.12, 0.08, cope, concrete, root, [0, AH + 0.04, z]);
    for (const x of [AW / 2 - cope / 2 + 0.06, -AW / 2 + cope / 2 - 0.06]) this.box(cope, 0.08, D, concrete, root, [x, AH + 0.04, 0]);
    const roofTop = AH - PARAPET;
    this.box(2.2, 2.3, 2.6, concrete, root, [-1.9, roofTop + 1.15, -1.6]);
    this.box(2.4, 0.12, 2.8, concrete, root, [-1.9, roofTop + 2.36, -1.6]);
    this.box(0.8, 1.9, 0.06, this.wood, root, [-1.6, roofTop + 0.95, -0.27]);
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
      2,
      new THREE.MeshPhysicalMaterial({ map: cellMap, roughness: 0.18, metalness: 0.4, clearcoat: 1, envMapIntensity: 1.4 }),
    );
    const alu = new THREE.MeshStandardMaterial({ color: "#a9afb5", roughness: 0.35, metalness: 0.8 });
    const geometry = new THREE.BoxGeometry(PANEL_W, 0.045, PANEL_H);
    const materials = [alu, alu, cells, alu, alu, alu];

    for (const side of [1, -1]) {
      const { slab } = this.roofSlab(side);
      const anchor = new THREE.Group();
      anchor.position.copy(slab.position);
      anchor.rotation.copy(slab.rotation);
      this.houseRoot.add(anchor);
      // Slab-local z runs from ridge to eave for the front slab, the other way for the back.
      const ridgeEnd = -side * (ROOF_LEN / 2);
      for (let r = 0; r < PANEL_ROWS; r++) {
        for (let c = 0; c < PANEL_COLS; c++) {
          const panel = this.mesh(geometry, materials, anchor);
          const along = 0.35 + PANEL_H / 2 + r * (PANEL_H + 0.03);
          panel.position.set((c - (PANEL_COLS - 1) / 2) * (PANEL_W + 0.03), ROOF_T / 2 + 0.07, ridgeEnd + side * along);
          this.pop(panel, this.panelPops);
        }
      }
    }
  }

  private buildBattery() {
    const body = this.highlight(3, new THREE.MeshStandardMaterial({ color: "#f1f1ed", roughness: 0.35 }));
    const led = new THREE.MeshStandardMaterial({ color: this.accent, emissive: this.accent.clone().multiplyScalar(0.8), emissiveIntensity: 1.2 });
    for (let i = 0; i < 3; i++) {
      const module = new THREE.Group();
      this.box(0.7, 0.44, 0.2, body, module, [0, 0, 0]);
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
    const chargerBody = this.highlight(5, new THREE.MeshStandardMaterial({ color: "#f3f3ef", roughness: 0.3 }));
    const ring = new THREE.MeshStandardMaterial({ color: this.accent, emissive: this.accent.clone().multiplyScalar(0.8), emissiveIntensity: 1.4 });
    this.box(0.3, 0.42, 0.14, chargerBody, charger, [0, 0, 0]);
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
    const dark = new THREE.MeshStandardMaterial({ color: "#2b2e31", roughness: 0.8 });
    const grille = new THREE.MeshStandardMaterial({ color: "#8f9499", roughness: 0.5, metalness: 0.6 });

    const unit = (fans: number) => {
      const group = new THREE.Group();
      const h = 0.18 + fans * 0.62;
      this.box(1.05, h, 0.42, casing, group, [0, 0.12 + h / 2, 0]);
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
