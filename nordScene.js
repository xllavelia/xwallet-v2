// NORD 3D engine.
// A compact graphite server built from physical layers. Everything is real
// geometry: chassis frame, PCB, components, ports and routed cables.
// The engine is imperative and framework-agnostic; Nord3D.jsx wraps it.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  NORD_DEVICE, NORD_SLOTS, componentPortPos, hubPortPos, cableControlPoints,
} from "./nordLayout";

const EASE_OUT = (t) => 1 - Math.pow(1 - t, 3);
const EASE_SPRING = (t) => {
  const c = 1.35;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const RARITY_TRIM = {
  common: 0x3a3c40, uncommon: 0x4a4d52, rare: 0x6a6f76,
  epic: 0x8a8270, legendary: 0xb9a46a, mythic: 0xf0dfad,
};

export function createNordScene(canvas, initialHandlers = {}) {
  const handlers = { ...initialHandlers };
  function setHandlers(h) { Object.assign(handlers, h); }

  // ---------------- renderer / scene / camera ----------------
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true, powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0.85, 0.3, 5.6);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2.8;
  controls.maxDistance = 7.5;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.78;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.8;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.45;
  controls.saveState();
  const stopAutoRotate = () => { controls.autoRotate = false; };
  canvas.addEventListener("pointerdown", stopAutoRotate, { once: true });

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xdfe3e8, 0x0a0a0b, 0.75));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(3, 4.5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfd6e0, 1.0);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const warm = new THREE.PointLight(0xf0dfad, 0.55, 9);
  warm.position.set(0, 1.4, 2.6);
  scene.add(warm);

  // ---------------- materials ----------------
  const M = {
    graphite: new THREE.MeshStandardMaterial({ color: 0x2b2c2f, metalness: 0.82, roughness: 0.38, envMapIntensity: 0.8 }),
    graphiteDark: new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0.5, roughness: 0.55, envMapIntensity: 0.6 }),
    graphiteLight: new THREE.MeshStandardMaterial({ color: 0x3b3d41, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9fa3a8, metalness: 1, roughness: 0.25, envMapIntensity: 1 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xb9a46a, metalness: 1, roughness: 0.32, envMapIntensity: 1 }),
    pcb: new THREE.MeshStandardMaterial({ color: 0x151a17, metalness: 0.25, roughness: 0.72, envMapIntensity: 0.4 }),
    chip: new THREE.MeshStandardMaterial({ color: 0x202225, metalness: 0.55, roughness: 0.45, envMapIntensity: 0.7 }),
    chipTop: new THREE.MeshStandardMaterial({ color: 0x303338, metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9 }),
    port: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, metalness: 0.4, roughness: 0.6 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xf0dfad, metalness: 0.6, roughness: 0.35, emissive: 0xf0dfad, emissiveIntensity: 0.08 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x111214, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
  };
  M.trace = new THREE.LineBasicMaterial({ color: 0x4c5a50, transparent: true, opacity: 0.5 });

  const trimCache = {};
  function trimMaterial(rarity) {
    const color = RARITY_TRIM[rarity] || RARITY_TRIM.common;
    if (!trimCache[color]) {
      trimCache[color] = new THREE.MeshStandardMaterial({
        color, metalness: 0.85, roughness: 0.32, envMapIntensity: 1,
        emissive: color, emissiveIntensity: rarity === "legendary" || rarity === "mythic" ? 0.12 : 0.03,
      });
    }
    return trimCache[color];
  }

  // ---------------- helpers ----------------
  function rbox(w, h, d, r = 0.012, seg = 2) {
    return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2.2));
  }
  function addBox(parent, w, h, d, x, y, z, material, r = 0.012) {
    const m = new THREE.Mesh(rbox(w, h, d, r), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function addCyl(parent, radius, height, x, y, z, material, axis = "z", radial = 14) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, radial), material);
    if (axis === "z") m.rotation.x = Math.PI / 2;
    if (axis === "x") m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ---------------- device + layers ----------------
  const device = new THREE.Group();
  scene.add(device);

  const layers = [];
  function makeLayer(name) {
    const group = new THREE.Group();
    device.add(group);
    const layer = { name, group, dir: 0 };
    layers.push(layer);
    return layer;
  }
  const L_BACK = makeLayer("back");
  const L_COOL = makeLayer("cooling");
  const L_POWER = makeLayer("power");
  const L_MID = makeLayer("mid");
  const L_BOARD = makeLayer("board");
  const L_PARTS = makeLayer("components");
  const L_FRONT = makeLayer("front");
  layers.forEach((l, i) => { l.dir = i - 3; });

  // Chassis frame (static, does not explode).
  const chassis = new THREE.Group();
  device.add(chassis);
  const { width: DW, height: DH } = NORD_DEVICE;
  addBox(chassis, 0.06, 2.42, 0.34, -DW / 2 + 0.03, 0, -0.01, M.graphite, 0.02);
  addBox(chassis, 0.06, 2.42, 0.34, DW / 2 - 0.03, 0, -0.01, M.graphite, 0.02);
  addBox(chassis, DW, 0.06, 0.34, 0, DH / 2 - 0.03, -0.01, M.graphite, 0.02);
  addBox(chassis, DW, 0.06, 0.34, 0, -DH / 2 + 0.03, -0.01, M.graphite, 0.02);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addCyl(chassis, 0.018, 0.4, sx * 0.7, sy * 1.16, 0, M.steel, "z", 10);
      addCyl(chassis, 0.034, 0.018, sx * 0.7, sy * 1.16, 0.2, M.graphiteLight, "z", 12);
      addBox(chassis, 0.045, 0.008, 0.006, sx * 0.7, sy * 1.16, 0.21, M.graphiteDark, 0.002);
    }
  }

  // Back plate.
  addBox(L_BACK.group, 1.42, 2.3, 0.025, 0, 0, -0.2, M.graphiteDark, 0.02);
  addBox(L_BACK.group, 0.34, 0.1, 0.01, 0.4, -0.95, -0.185, M.graphite, 0.01);
  addBox(L_BACK.group, 0.22, 0.012, 0.012, 0.4, -0.95, -0.178, M.gold, 0.004);

  // Cooling manifold: radiator, pipes, fins.
  addBox(L_COOL.group, 1.3, 0.1, 0.16, 0, 1.02, -0.06, M.graphiteLight, 0.02);
  for (let i = 0; i < 16; i++) {
    addBox(L_COOL.group, 1.24, 0.012, 0.11, 0, 0.98 + i * 0.005, -0.06, M.graphite, 0.003);
  }
  addCyl(L_COOL.group, 0.022, 1.2, 0, 0.96, -0.14, M.steel, "x", 10);
  addCyl(L_COOL.group, 0.022, 1.2, 0, 0.88, -0.14, M.steel, "x", 10);
  addBox(L_COOL.group, 0.1, 0.1, 0.1, -0.5, 0.9, -0.1, M.graphiteDark, 0.02);
  addBox(L_COOL.group, 0.1, 0.1, 0.1, 0.5, 0.9, -0.1, M.graphiteDark, 0.02);

  // Power tray.
  addBox(L_POWER.group, 1.1, 0.05, 0.24, 0, -0.85, -0.08, M.graphite, 0.015);
  addBox(L_POWER.group, 0.06, 0.18, 0.22, -0.53, -0.77, -0.08, M.graphite, 0.015);
  addBox(L_POWER.group, 0.06, 0.18, 0.22, 0.53, -0.77, -0.08, M.graphite, 0.015);

  // Mid tray frame.
  addBox(L_MID.group, 1.34, 0.04, 0.24, 0, 0.86, -0.04, M.graphite, 0.01);
  addBox(L_MID.group, 1.34, 0.04, 0.24, 0, -0.86, -0.04, M.graphite, 0.01);
  addBox(L_MID.group, 0.04, 1.72, 0.24, -0.65, 0, -0.04, M.graphite, 0.01);
  addBox(L_MID.group, 0.04, 1.72, 0.24, 0.65, 0, -0.04, M.graphite, 0.01);

  // Motherboard PCB.
  const pcb = addBox(L_BOARD.group, 1.22, 1.78, 0.035, 0, 0, 0.02, M.pcb, 0.02);
  pcb.name = "pcb";
  // Traces on the PCB surface.
  {
    const pts = [];
    for (let i = 0; i < 30; i++) {
      const y = -0.82 + i * 0.056;
      const x0 = -0.56;
      const x1 = -0.2 + (i % 7) * 0.09;
      pts.push(new THREE.Vector3(x0, y, 0.04), new THREE.Vector3(x1, y, 0.04));
      if (i % 3 === 0) {
        pts.push(new THREE.Vector3(x1, y, 0.04), new THREE.Vector3(x1, y + 0.05, 0.04));
      }
      const x2 = 0.2 + (i % 5) * 0.07;
      pts.push(new THREE.Vector3(x2, y, 0.04), new THREE.Vector3(0.56, y, 0.04));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    L_BOARD.group.add(new THREE.LineSegments(geo, M.trace));
  }
  // Surface-mount parts and chipsets on the PCB.
  for (let i = 0; i < 22; i++) {
    const x = -0.5 + (i * 0.137) % 1.0;
    const y = -0.7 + (i * 0.211) % 1.4;
    addBox(L_BOARD.group, 0.035, 0.02, 0.012, x, y, 0.045, M.chip, 0.003);
  }
  addBox(L_BOARD.group, 0.16, 0.16, 0.03, 0, -0.05, 0.05, M.chipTop, 0.01);
  addBox(L_BOARD.group, 0.08, 0.08, 0.02, 0, -0.05, 0.07, M.graphiteDark, 0.008);

  // Front bezel + glass.
  addBox(L_FRONT.group, 0.05, 2.36, 0.03, -DW / 2 + 0.025, 0, 0.195, M.graphiteLight, 0.012);
  addBox(L_FRONT.group, 0.05, 2.36, 0.03, DW / 2 - 0.025, 0, 0.195, M.graphiteLight, 0.012);
  addBox(L_FRONT.group, 1.5, 0.05, 0.03, 0, DH / 2 - 0.025, 0.195, M.graphiteLight, 0.012);
  addBox(L_FRONT.group, 1.5, 0.05, 0.03, 0, -DH / 2 + 0.025, 0.195, M.graphiteLight, 0.012);
  const glass = addBox(L_FRONT.group, 1.46, 2.32, 0.012, 0, 0, 0.205, M.glass, 0.02);
  glass.renderOrder = 5;

  // Status LED.
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x333333, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.4 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), ledMat);
  led.position.set(0.6, -1.13, 0.212);
  L_FRONT.group.add(led);

  // ---------------- slots ----------------
  const raycaster = new THREE.Raycaster();
  const pickables = [];
  const slotViews = new Map();
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const outlineMatBase = { color: 0xf0dfad, transparent: true, opacity: 0 };

  for (const [slotId, layout] of Object.entries(NORD_SLOTS)) {
    const [w, h, d] = layout.size;
    const [x, y, z] = layout.pos;
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, d + 0.07), hitMat);
    hitbox.position.set(x, y, z);
    hitbox.userData = { kind: "slot", slotId };
    device.add(hitbox);
    pickables.push(hitbox);

    const outlineMat = new THREE.LineBasicMaterial({ ...outlineMatBase });
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(w * 1.08, h * 1.08, d * 1.08)),
      outlineMat,
    );
    outline.position.set(x, y, z);
    device.add(outline);

    const partGroup = new THREE.Group();
    partGroup.position.set(x, y, z);
    device.add(partGroup);

    slotViews.set(slotId, {
      layout, hitbox, outline, outlineMat, outlineTarget: 0,
      partGroup, partId: null, family: layout.kind,
    });
    // Board and power parts sit in their own layers.
    if (slotId.startsWith("power.")) L_POWER.group.attach(partGroup);
    else if (slotId.startsWith("cooling.")) L_COOL.group.attach(partGroup);
    else if (slotId === "board.main") L_BOARD.group.attach(partGroup);
    else L_PARTS.group.attach(partGroup);
  }

  // ---------------- component art ----------------
  function makePart(def, slotId) {
    const view = slotViews.get(slotId);
    const [w, h, d] = view.layout.size;
    const g = new THREE.Group();
    const trim = trimMaterial(def.rarity);

    // Shared base plate.
    addBox(g, w * 0.9, h * 0.9, d * 0.5, 0, 0, 0, M.pcb, 0.012);

    switch (def.category) {
      case "cpu": {
        addBox(g, w * 0.6, h * 0.6, d * 0.7, 0, 0, d * 0.32, M.chipTop, 0.02);
        addBox(g, w * 0.34, h * 0.34, d * 0.4, 0, 0, d * 0.55, M.graphiteLight, 0.015);
        addBox(g, w * 0.12, h * 0.12, d * 0.12, w * 0.17, h * 0.17, d * 0.5, M.gold, 0.006);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          addCyl(g, 0.018, 0.06, sx * w * 0.3, sy * h * 0.3, d * 0.25, M.steel, "z", 8);
        }
        for (let i = 0; i < 10; i++) {
          addBox(g, 0.012, 0.03, 0.012, -w * 0.4 + i * w * 0.088, -h * 0.4, d * 0.2, M.gold, 0.002);
        }
        break;
      }
      case "chip": {
        addBox(g, w * 0.55, h * 0.55, d * 0.5, 0, 0, d * 0.4, M.chipTop, 0.015);
        addBox(g, w * 0.18, h * 0.18, d * 0.3, 0, 0, d * 0.6, M.graphiteLight, 0.008);
        addBox(g, w * 0.06, h * 0.06, 0.006, -w * 0.25, h * 0.25, d * 0.4, M.gold, 0.002);
        break;
      }
      case "ram": {
        addBox(g, w * 0.7, h * 0.94, d * 0.45, 0, 0, 0, M.pcb, 0.008);
        for (let i = 0; i < 5; i++) {
          addBox(g, w * 0.55, h * 0.13, d * 0.3, 0, -h * 0.34 + i * h * 0.17, d * 0.3, M.chip, 0.006);
        }
        addBox(g, w * 0.7, h * 0.05, d * 0.2, 0, -h * 0.48, d * 0.1, M.gold, 0.004);
        break;
      }
      case "storage": {
        addBox(g, w * 0.9, h * 0.7, d * 0.5, 0, 0, d * 0.2, M.graphiteDark, 0.01);
        addBox(g, w * 0.5, h * 0.2, d * 0.3, -w * 0.1, 0, d * 0.5, M.chip, 0.006);
        addBox(g, w * 0.3, h * 0.08, 0.006, w * 0.15, -h * 0.2, d * 0.5, trim, 0.002);
        break;
      }
      case "psu": {
        addBox(g, w * 0.92, h * 0.82, d * 0.8, 0, 0, 0, M.graphiteDark, 0.02);
        for (let i = 0; i < 7; i++) {
          addBox(g, w * 0.7, 0.008, 0.01, 0, -h * 0.2 + i * h * 0.06, d * 0.42, M.graphiteLight, 0.002);
        }
        const fan = addCyl(g, h * 0.22, 0.02, 0, h * 0.16, d * 0.44, M.graphite, "z", 18);
        fan.name = "fan";
        addBox(g, w * 0.2, h * 0.1, 0.006, -w * 0.25, -h * 0.32, d * 0.44, trim, 0.002);
        break;
      }
      case "cooling": {
        for (let i = 0; i < 9; i++) {
          addBox(g, w * 0.85, 0.012, d * 0.75, 0, -h * 0.35 + i * h * 0.085, -d * 0.05, M.graphiteLight, 0.003);
        }
        const fan = addCyl(g, h * 0.28, 0.02, 0, h * 0.18, d * 0.42, M.graphite, "z", 18);
        fan.name = "fan";
        for (let i = 0; i < 6; i++) {
          const blade = addBox(g, h * 0.24, 0.03, 0.008, 0, h * 0.18, d * 0.47, M.graphiteDark, 0.004);
          blade.rotation.z = (i / 6) * Math.PI * 2;
          blade.position.x = Math.cos((i / 6) * Math.PI * 2) * h * 0.12;
          blade.position.y = h * 0.18 + Math.sin((i / 6) * Math.PI * 2) * h * 0.12;
        }
        break;
      }
      case "board": {
        addBox(g, w * 0.18, h * 0.18, 0.02, 0, -0.05, 0.03, M.chipTop, 0.01);
        addBox(g, w * 0.5, h * 0.05, 0.015, 0, h * 0.75, 0.03, trim, 0.004);
        for (let i = 0; i < 4; i++) {
          addBox(g, 0.07, 0.035, 0.02, -w * 0.35 + i * 0.09, h * 0.68, 0.03, M.graphiteDark, 0.004);
        }
        break;
      }
      default: {
        // controller / addon / module / connector
        addBox(g, w * 0.55, h * 0.4, d * 0.5, 0, 0, d * 0.3, M.chipTop, 0.01);
        addBox(g, w * 0.2, h * 0.2, d * 0.3, -w * 0.25, h * 0.2, d * 0.3, M.chip, 0.006);
        addBox(g, w * 0.12, h * 0.12, d * 0.3, w * 0.25, -h * 0.2, d * 0.3, M.gold, 0.004);
        addBox(g, w * 0.85, h * 0.06, 0.006, 0, -h * 0.42, d * 0.3, trim, 0.002);
      }
    }
    g.userData = { kind: "component", slotId, componentId: def.id };
    g.traverse((o) => { if (o.isMesh) o.userData = g.userData; });
    return g;
  }

  // ---------------- ports ----------------
  const portViews = new Map();
  const portPositions = new Map();
  const portMatCache = {};

  function portMaterial(kind) {
    const key = "ring:" + kind;
    if (!portMatCache[key]) {
      portMatCache[key] = new THREE.MeshStandardMaterial({
        color: kind === "pwr" ? 0xb9a46a : kind === "data" ? 0x8f959c : 0x7f8a86,
        metalness: 1, roughness: 0.3, emissive: 0xf0dfad, emissiveIntensity: 0,
      });
    }
    return portMatCache[key].clone();
  }

  function addPort(portId, pos, kind) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), M.port);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const ringMat = portMaterial(kind);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 18), ringMat);
    ring.position.z = 0.026;
    g.add(ring);
    g.userData = { kind: "port", portId };
    g.traverse((o) => { if (o.isMesh) o.userData = g.userData; });
    device.add(g);
    pickables.push(g);
    portViews.set(portId, { group: g, ring, ringMat, kind, baseScale: 1 });
    portPositions.set(portId, pos);
  }

  function clearPorts() {
    for (const [, p] of portViews) {
      device.remove(p.group);
      p.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      p.ringMat.dispose();
      const i = pickables.indexOf(p.group);
      if (i >= 0) pickables.splice(i, 1);
    }
    portViews.clear();
    portPositions.clear();
  }

  let hubPorts = { power: 0, data: 0, cool: 0 };

  function rebuildPorts(installed) {
    clearPorts();
    installed.forEach((def, slotId) => {
      if (def.watts > 0) addPort(slotId + ":pwr", componentPortPos(slotId, "pwr"), "pwr");
      if (def.category !== "board" && ["cpu", "chip", "ram", "storage", "controller", "addon", "module", "connector"].includes(def.category)) {
        addPort(slotId + ":data", componentPortPos(slotId, "data"), "data");
      }
      if (def.category === "cooling" && def.coolPorts > 0) {
        addPort(slotId + ":cool", componentPortPos(slotId, "cool"), "cool");
      }
    });
    for (let i = 0; i < hubPorts.data; i++) addPort("hub:data:" + i, hubPortPos("data", i, hubPorts.data), "data");
    for (let i = 0; i < hubPorts.power; i++) addPort("hub:pwr:" + i, hubPortPos("pwr", i, hubPorts.power), "pwr");
    for (let i = 0; i < hubPorts.cool; i++) addPort("hub:cool:" + i, hubPortPos("cool", i, hubPorts.cool), "cool");
  }

  // ---------------- wires ----------------
  const wireGroup = new THREE.Group();
  device.add(wireGroup);
  let wireKeys = new Set();

  function cableColor(kind) {
    if (kind === "pwr") return 0x2c2722;
    if (kind === "data") return 0x24272c;
    return 0x22282a;
  }

  function rebuildWires(wires) {
    // Remove old.
    for (const child of [...wireGroup.children]) {
      wireGroup.remove(child);
      child.geometry?.dispose();
      if (child.material && child.material !== hitMat && child.material !== M.graphiteDark) {
        child.material.dispose();
      }
      const i = pickables.indexOf(child.userData?.hit);
      if (i >= 0) pickables.splice(i, 1);
    }
    const nextKeys = new Set();
    wires.forEach((w) => {
      const a = portPositions.get(w.from);
      const b = portPositions.get(w.to);
      if (!a || !b) return;
      const key = w.from + "|" + w.to;
      nextKeys.add(key);
      const curve = new THREE.CatmullRomCurve3(
        cableControlPoints(a, b).map((p) => new THREE.Vector3(p[0], p[1], p[2])),
      );
      const geo = new THREE.TubeGeometry(curve, 40, 0.012, 6, false);
      const mat = new THREE.MeshStandardMaterial({
        color: cableColor(w.kind), metalness: 0.35, roughness: 0.5,
        emissive: 0xf0dfad, emissiveIntensity: clamp((w.quality - 0.5) * 0.35, 0, 0.12),
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { kind: "wire", from: w.from, to: w.to };
      wireGroup.add(mesh);

      // Fat invisible tube as an easy click target.
      const hitGeo = new THREE.TubeGeometry(curve, 24, 0.045, 4, false);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.userData = mesh.userData;
      mesh.userData.hit = hit;
      wireGroup.add(hit);
      pickables.push(hit);

      // End connectors.
      for (const p of [a, b]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10), M.graphiteDark);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(p[0], p[1], p[2]);
        wireGroup.add(cap);
      }

      if (!wireKeys.has(key)) {
        const count = geo.index.count;
        geo.setDrawRange(0, 0);
        animate(650, (t) => geo.setDrawRange(0, Math.floor(count * EASE_OUT(t))));
      }
    });
    wireKeys = nextKeys;
  }

  // ---------------- build ----------------
  let currentState = null;
  let installedNow = new Map();
  let stateSignature = "";

  function disposeObject(obj) {
    obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  function removePartView(view) {
    const group = view.partGroup;
    for (const child of [...group.children]) {
      group.remove(child);
      disposeObject(child);
      const i = pickables.indexOf(child);
      if (i >= 0) pickables.splice(i, 1);
    }
    view.partId = null;
  }

  function setBuild(entries) {
    const bySlot = new Map(entries.map((e) => [e.slotId, e.componentId]));
    const catalog = new Map((currentState?.catalog || []).map((c) => [c.id, c]));

    for (const [slotId, view] of slotViews) {
      const nextId = bySlot.get(slotId) || null;
      if (view.partId === nextId) continue;
      if (view.partId) {
        removePartView(view);
      }
      if (nextId) {
        const def = catalog.get(nextId);
        if (!def) continue;
        const mesh = makePart(def, slotId);
        view.partGroup.add(mesh);
        pickables.push(mesh);
        view.partId = nextId;
        const target = new THREE.Vector3(0, 0, 0);
        mesh.position.set(0, 0.55, 0.18);
        mesh.scale.setScalar(1.35);
        mesh.rotation.z = 0.08;
        animate(520, (t) => {
          const e = EASE_SPRING(t);
          mesh.position.lerpVectors(new THREE.Vector3(0, 0.55, 0.18), target, e);
          mesh.scale.setScalar(1.35 + (1 - 1.35) * e);
          mesh.rotation.z = 0.08 * (1 - e);
        });
        pulseAt(view.layout.pos, def.rarity);
      }
    }
  }

  // A short warm ring pulse when a part clicks into place.
  const pulses = [];
  function pulseAt(pos, rarity) {
    const mat = new THREE.MeshBasicMaterial({
      color: RARITY_TRIM[rarity] || 0xf0dfad, transparent: true, opacity: 0.55, depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.14, 32), mat);
    ring.position.set(pos[0], pos[1], pos[2] + 0.06);
    device.add(ring);
    const start = performance.now();
    pulses.push({ ring, start, dur: 620 });
  }

  // ---------------- selection / pending port ----------------
  let selectedId = null;
  let pendingPort = null;

  function setSelected(componentId) {
    selectedId = componentId;
    const def = currentState?.catalog?.find((c) => c.id === componentId);
    for (const [, view] of slotViews) {
      const family = view.family;
      const free = !view.partId;
      view.outlineTarget = def && free && def.slotFamily === family ? 0.85 : 0;
    }
  }

  function setPendingPort(portId) {
    pendingPort = portId;
    for (const [id, p] of portViews) {
      const active = portId && id !== portId && p.kind === portViews.get(portId)?.kind;
      p.ringMat.emissiveIntensity = active ? 0.9 : 0;
      p.highlight = !!active;
    }
  }

  // ---------------- state ----------------
  function setState(state) {
    currentState = state;
    hubPorts = state.hubPorts || { power: 0, data: 0, cool: 0 };
    const installed = new Map();
    const catalog = new Map((state.catalog || []).map((c) => [c.id, c]));
    for (const e of state.build || []) {
      const def = catalog.get(e.componentId);
      if (def) installed.set(e.slotId, def);
    }
    installedNow = installed;
    // Polling returns the same payload every few seconds: only rebuild the
    // geometry when the physical build actually changed.
    const signature = JSON.stringify([state.build, state.wires, state.hubPorts]);
    if (signature !== stateSignature) {
      stateSignature = signature;
      rebuildPorts(installed);
      setBuild(state.build || []);
      rebuildWires(state.wires || []);
    }
    if (selectedId) setSelected(selectedId);
    if (pendingPort) setPendingPort(pendingPort);
    updateLed(state.stats);
  }

  function updateLed(stats) {
    if (!stats) return;
    const tone = stats.status;
    const color = tone === "online" ? 0xf0dfad
      : tone === "throttled" ? 0xd8b978
      : tone === "critical" || tone === "unstable" ? 0xb56a5a
      : 0x2a2a2a;
    ledMat.color.setHex(color);
    ledMat.emissive.setHex(color);
    ledMat.emissiveIntensity = tone === "offline" || tone === "empty" || tone === "idle" ? 0.08 : 0.55;
  }

  // ---------------- interactions ----------------
  let pointerDown = null;

  function ndc(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  function pick(clientX, clientY) {
    raycaster.setFromCamera(ndc(clientX, clientY), camera);
    const hits = raycaster.intersectObjects(pickables, true);
    let best = null;
    let bestPriority = 0;
    for (const hit of hits.slice(0, 10)) {
      let o = hit.object;
      while (o && !o.userData?.kind) o = o.parent;
      if (!o) continue;
      const kind = o.userData.kind;
      const priority = kind === "port" ? 4 : kind === "wire" ? 3 : kind === "component" ? 2 : 1;
      if (priority > bestPriority) {
        bestPriority = priority;
        best = o.userData;
      }
    }
    return best;
  }

  function onPointerDown(e) {
    pointerDown = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e) {
    if (!pointerDown) return;
    const moved = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
    pointerDown = null;
    if (moved > 7) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.kind === "slot") handlers.onSlotClick?.(hit.slotId);
    else if (hit.kind === "component") handlers.onComponentClick?.(hit.slotId, hit.componentId);
    else if (hit.kind === "port") handlers.onPortClick?.(hit.portId);
    else if (hit.kind === "wire") handlers.onWireClick?.(hit.from, hit.to);
  }
  function onPointerMove(e) {
    if (e.buttons !== 0) return;
    const hit = pick(e.clientX, e.clientY);
    canvas.style.cursor = hit && hit.kind !== "slot" ? "pointer" : "default";
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointermove", onPointerMove);

  function dropAt(clientX, clientY, componentId) {
    const rect = canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const hit = pick(clientX, clientY);
    if (hit && hit.kind === "slot") return hit.slotId;
    if (hit && hit.kind === "component") return hit.slotId;
    return null;
  }

  // ---------------- animation ----------------
  const animations = [];
  function animate(dur, fn, done) {
    animations.push({ start: performance.now(), dur, fn, done });
  }

  let explodeValue = 0;
  let explodeTarget = 0;
  function setExploded(on) { explodeTarget = on ? 1 : 0; }
  function resetView() { controls.reset(); controls.autoRotate = false; }

  // ---------------- resize + loop ----------------
  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || 1;
    const h = parent.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  let raf = 0;
  let stopped = false;
  function frame(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    controls.update();

    // Layer explode with easing.
    if (Math.abs(explodeValue - explodeTarget) > 0.001) {
      explodeValue += (explodeTarget - explodeValue) * 0.12;
      layers.forEach((l) => { l.group.position.z = l.dir * 0.13 * explodeValue; });
    }

    // Slot outlines.
    for (const [, v] of slotViews) {
      const cur = v.outlineMat.opacity;
      const next = cur + (v.outlineTarget - cur) * 0.15;
      v.outlineMat.opacity = next;
    }

    // Port pulse.
    for (const [, p] of portViews) {
      if (p.highlight) {
        const s = 1 + Math.sin(now * 0.006) * 0.18;
        p.ring.scale.setScalar(s);
      } else if (p.ring.scale.x !== 1) {
        p.ring.scale.setScalar(1);
      }
    }

    // Ring pulses.
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      const t = clamp((now - p.start) / p.dur, 0, 1);
      p.ring.scale.setScalar(1 + t * 3.2);
      p.ring.material.opacity = 0.55 * (1 - t);
      if (t >= 1) {
        device.remove(p.ring);
        p.ring.geometry.dispose();
        p.ring.material.dispose();
        pulses.splice(i, 1);
      }
    }

    // Fans spin with the current efficiency.
    const speed = currentState?.stats?.status === "online"
      ? 0.02 + (currentState.stats.efficiency / 100) * 0.16 : 0;
    if (speed > 0) {
      for (const [, v] of slotViews) {
        v.partGroup.traverse((o) => {
          if (o.name === "fan") o.rotation.z += speed;
        });
      }
    }

    // Tweens.
    for (let i = animations.length - 1; i >= 0; i--) {
      const a = animations[i];
      const t = clamp((now - a.start) / a.dur, 0, 1);
      a.fn(t);
      if (t >= 1) {
        if (a.done) a.done();
        animations.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  function dispose() {
    stopped = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointermove", onPointerMove);
    controls.dispose();
    renderer.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }

  return {
    setHandlers, setState, setSelected, setPendingPort,
    setExploded, resetView, dropAt, dispose,
  };
}
