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

const PANEL_W = 1.72;
const PANEL_H = 1.13;
const PANEL_COLS = 3;
const PANEL_ROWS = 4;

const LIME = new THREE.Color("#d8f07a");

type Vec = [number, number, number];
type Preset = { pos: Vec; target: Vec; orbit?: boolean };

/** Camera framing per planner step (same order as `steps`). */
const presets: Preset[] = [
  { pos: [-13, 8.5, 16], target: [0, 3, 1.5] }, // Woning
  { pos: [-2.5, 3.6, 15.5], target: [0, 2.9, 3] }, // Verbruik
  { pos: [-3, 14.5, 13], target: [0, 6.9, 2] }, // Zonnepanelen
  { pos: [3.6, 2.3, -8.8], target: [1, 1.2, -4] }, // Batterij
  { pos: [-8.8, 3.8, 12.8], target: [-1.8, 1, 6] }, // Laadpaal
  { pos: [6.3, 2.6, -8.4], target: [2.3, 0.7, -4.3] }, // Warmtepomp
  { pos: [14, 10, 15], target: [0, 3, 1.5], orbit: true }, // Overzicht
];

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
  private neighbourLeft!: THREE.MeshStandardMaterial;
  private neighbourRight!: THREE.MeshStandardMaterial;
  private neighbourTarget = { left: 0, right: 0 };
  private glass!: THREE.MeshPhysicalMaterial;
  private fans: THREE.Object3D[] = [];
  /** Materials that pulse lime while their step is active. */
  private highlights: Record<number, THREE.MeshStandardMaterial[]> = {};

  constructor(private container: HTMLElement) {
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

    this.buildLights();
    this.buildGround();
    this.buildHouse();
    this.buildNeighbours();
    this.buildSolar();
    this.buildBattery();
    this.buildEv();
    this.buildHeatPumps();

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
    this.carPop.target = state.ev ? 1 : 0;
    this.chargerPop.target = state.ev && state.home > 0 ? 1 : 0;
    this.cablePop.target = state.ev && state.home > 0 ? 1 : 0;
    this.hybridPop.target = state.hp === "hybrid" ? 1 : 0;
    this.fullPop.target = state.hp === "full" ? 1 : 0;
    const both = state.type === "terraced" || state.type === "apartment";
    const one = state.type === "corner" || state.type === "semi";
    this.neighbourTarget = { left: both ? 1 : 0, right: both || one ? 1 : 0 };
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
  private presetPosition(step: number) {
    const preset = presets[step];
    const target = new THREE.Vector3(...preset.target);
    const offset = new THREE.Vector3(...preset.pos).sub(target);
    offset.multiplyScalar(Math.max(1, 1.7 / this.aspect));
    return { pos: target.clone().add(offset), target };
  }

  private applyPreset(step: number, instant: boolean) {
    this.controls.autoRotate = !!presets[step].orbit && !this.reducedMotion;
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

    this.neighbourLeft.opacity += (this.neighbourTarget.left * 0.5 - this.neighbourLeft.opacity) * ease;
    this.neighbourRight.opacity += (this.neighbourTarget.right * 0.5 - this.neighbourRight.opacity) * ease;
    this.neighbourLeft.visible = this.neighbourLeft.opacity > 0.01;
    this.neighbourRight.visible = this.neighbourRight.opacity > 0.01;

    // Lights go on inside while the usage step is active.
    const glow = this.step === 1 ? 1.1 : 0;
    this.glass.emissiveIntensity += (glow - this.glass.emissiveIntensity) * ease;

    const pulse = 0.09 + 0.09 * Math.sin(time * 3.2);
    for (const [step, materials] of Object.entries(this.highlights)) {
      const active = Number(step) === this.step;
      for (const material of materials) {
        material.emissive.copy(LIME);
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

  private buildHouse() {
    const brickMap = brickTexture();
    const brick = new THREE.MeshStandardMaterial({ map: brickMap, roughness: 0.95 });
    const frame = new THREE.MeshStandardMaterial({ color: "#f4f3ee", roughness: 0.5 });
    const sill = new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.7 });
    const wood = new THREE.MeshStandardMaterial({ color: "#9a5a32", roughness: 0.6 });
    this.glass = new THREE.MeshPhysicalMaterial({
      color: "#aab9c2",
      roughness: 0.06,
      metalness: 0.1,
      envMapIntensity: 1.6,
      emissive: new THREE.Color("#ffcf8a"),
      emissiveIntensity: 0,
    });
    const house = new THREE.Group();
    this.scene.add(house);

    // Front and back facades: brick wall with openings, frames and glass. Built facing +z, outer face at z = 0.
    const facade = (openings: Opening[]) => {
      const group = new THREE.Group();
      const shape = new THREE.Shape()
        .moveTo(-W / 2, 0)
        .lineTo(W / 2, 0)
        .lineTo(W / 2, H)
        .lineTo(-W / 2, H)
        .lineTo(-W / 2, 0);
      for (const o of openings) {
        shape.holes.push(new THREE.Path().moveTo(o.x0, o.y0).lineTo(o.x0, o.y1).lineTo(o.x1, o.y1).lineTo(o.x1, o.y0).lineTo(o.x0, o.y0));
      }
      const wall = this.mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }), brick, group);
      wall.position.z = -T;

      for (const o of openings) {
        const w = o.x1 - o.x0;
        const h = o.y1 - o.y0;
        const cx = (o.x0 + o.x1) / 2;
        const cy = (o.y0 + o.y1) / 2;
        const f = 0.08;
        const bar = (bw: number, bh: number, x: number, y: number) => this.box(bw, bh, 0.12, frame, group, [x, y, -0.09]);
        bar(w, f, cx, o.y1 - f / 2);
        bar(f, h, o.x0 + f / 2, cy);
        bar(f, h, o.x1 - f / 2, cy);
        if (o.door) {
          this.box(w - 2 * f, h - f, 0.06, wood, group, [cx, cy - f / 2, -0.13]);
          this.box(w - 2 * f - 0.3, h * 0.5, 0.07, this.glass, group, [cx, cy + h * 0.12, -0.125]);
          this.box(0.04, 0.22, 0.06, sill, group, [o.x0 + f + 0.08, cy - 0.1, -0.08]);
          continue;
        }
        bar(w, f, cx, o.y0 + f / 2);
        for (const x of o.mullionX ?? []) bar(f * 0.8, h, x, cy);
        for (const y of o.transomY ?? []) bar(w, f * 0.8, cx, y);
        const pane = this.mesh(new THREE.PlaneGeometry(w, h), this.glass, group);
        pane.position.set(cx, cy, -0.16);
        this.box(w + 0.14, 0.06, 0.22, sill, group, [cx, o.y0 - 0.03, 0.02]);
      }
      house.add(group);
      return group;
    };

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
    this.backFacade = back;

    // Side walls with the gable triangle; they sit between the front and back walls.
    const a = D / 2 - T;
    const gable = new THREE.Shape()
      .moveTo(-a, 0)
      .lineTo(a, 0)
      .lineTo(a, H)
      .lineTo(D / 2, H)
      .lineTo(0, H + R)
      .lineTo(-D / 2, H)
      .lineTo(-a, H)
      .lineTo(-a, 0);
    const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: T, bevelEnabled: false });
    for (const x of [-W / 2, W / 2 - T]) {
      const side = this.mesh(gableGeo, brick, house);
      side.rotation.y = Math.PI / 2;
      side.position.x = x;
    }

    // Roof: two tiled slabs, ridge cap, gutters and a vent pipe.
    const tilesMap = roofTexture();
    tilesMap.repeat.set(ROOF_W, ROOF_LEN);
    const tiles = new THREE.MeshStandardMaterial({ map: tilesMap, bumpMap: tilesMap, bumpScale: 2, roughness: 0.85 });
    const trim = new THREE.MeshStandardMaterial({ color: "#2c2d30", roughness: 0.8 });
    const gutter = new THREE.MeshStandardMaterial({ color: "#d9d8d4", roughness: 0.4, metalness: 0.3 });
    for (const side of [1, -1]) {
      const { slab, eave } = this.roofSlab(side);
      const roof = this.mesh(new THREE.BoxGeometry(ROOF_W, ROOF_T, ROOF_LEN), [trim, trim, tiles, trim, trim, trim], house);
      roof.position.copy(slab.position);
      roof.rotation.copy(slab.rotation);
      this.box(ROOF_W, 0.13, 0.15, gutter, house, [0, eave.y - 0.06, eave.z + side * 0.06]);
    }
    const ridge = this.mesh(new THREE.CylinderGeometry(0.13, 0.13, ROOF_W, 12), trim, house);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = H + R + ROOF_T / Math.cos(ALPHA) - 0.02;

    const pipe = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 12), trim, house);
    const ventOnSlope = this.roofPoint(-1, -2, 0.9);
    pipe.position.copy(ventOnSlope).y += 0.3;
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
    const ghost = () =>
      new THREE.MeshStandardMaterial({ color: "#e7e3da", transparent: true, opacity: 0, depthWrite: false, roughness: 1 });
    this.neighbourLeft = ghost();
    this.neighbourRight = ghost();
    for (const [material, x] of [
      [this.neighbourLeft, -W / 2 - W + 0.02],
      [this.neighbourRight, W / 2 + 0.02],
    ] as const) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.y = Math.PI / 2;
      mesh.position.x = x;
      this.scene.add(mesh);
    }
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
      this.scene.add(anchor);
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
    const led = new THREE.MeshStandardMaterial({ color: "#d8f07a", emissive: "#b6e03c", emissiveIntensity: 1.2 });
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
    const paint = new THREE.MeshPhysicalMaterial({ color: "#1e5b44", roughness: 0.3, metalness: 0.5, clearcoat: 1 });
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
    const ring = new THREE.MeshStandardMaterial({ color: "#d8f07a", emissive: "#b6e03c", emissiveIntensity: 1.4 });
    this.box(0.3, 0.42, 0.14, chargerBody, charger, [0, 0, 0]);
    const light = this.mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24), ring, charger);
    light.position.set(0, 0.06, 0.075);
    charger.position.set(-2.72, 1.25, D / 2 + 0.07);
    this.scene.add(charger);
    this.chargerPop = this.pop(charger);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.72, 1.04, D / 2 + 0.1),
      new THREE.Vector3(-2.8, 0.25, D / 2 + 0.4),
      new THREE.Vector3(-2.65, 0.06, D / 2 + 1.0),
      new THREE.Vector3(-2.6, 0.45, 5.62),
      new THREE.Vector3(-2.55, 0.7, 5.75),
    ]);
    const cable = this.mesh(new THREE.TubeGeometry(curve, 48, 0.025, 8), new THREE.MeshStandardMaterial({ color: "#1f2124", roughness: 0.6 }), this.scene);
    this.cablePop = this.pop(cable);
  }

  private buildHeatPumps() {
    const casing = this.highlight(5, new THREE.MeshStandardMaterial({ color: "#e6e6e1", roughness: 0.45 }));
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
