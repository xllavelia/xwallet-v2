// NORD 3D engine — smartphone teardown (reference-photo accurate).
// Builds a graphite chassis with 5 movable panels (hinge/slide/magnet),
// PCB with flat traces, smartphone components, braided external cables.
// Imperative; Nord3D.jsx wraps it.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  NORD_DEVICE, NORD_SLOTS, PANEL_KINDS, RARITY_COLOR,
  componentPortPos, hubPortPos, cableControlPoints,
} from "./nordLayout.js";
import {
  CableTrace, BraidedCable, buildComponent, graphiteMat, goldTrimMat,
  glassMat, pcbMat, traceMat, batteryMat, brassMat, screwMat,
} from "./nordModelLoader.js";

const EASE_OUT = (t) => 1 - Math.pow(1 - t, 3);
const EASE_SPRING = (t) => {
  const c = 1.35;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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
  renderer.setClearColor(0x1a1b1d, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1b1d);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 6.2);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.minDistance = 3.0;
  controls.maxDistance = 9.0;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.78;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.8;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.4;
  controls.saveState();
  const stopAutoRotate = () => { controls.autoRotate = false; };
  canvas.addEventListener("pointerdown", stopAutoRotate, { once: true });

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xdfe3e8, 0x0a0a0b, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(3, 4.5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfd6e0, 1.1);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const warm = new THREE.PointLight(0xf0dfad, 0.5, 9);
  warm.position.set(0, 1.4, 2.6);
  scene.add(warm);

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
  const L_TRACES = makeLayer("traces");
  const L_CABLES = makeLayer("cables");
  layers.forEach((l, i) => { l.dir = i - 4; });

  const { width: DW, height: DH, depth: DD } = NORD_DEVICE;

  // Chassis frame (static, does not explode).
  const chassis = new THREE.Group();
  device.add(chassis);
  addBox(chassis, 0.05, DH + 0.04, DD + 0.06, -DW / 2 + 0.025, 0, 0, graphiteMat, 0.02);
  addBox(chassis, 0.05, DH + 0.04, DD + 0.06, DW / 2 - 0.025, 0, 0, graphiteMat, 0.02);
  addBox(chassis, DW, 0.05, DD + 0.06, 0, DH / 2 - 0.025, 0, graphiteMat, 0.02);
  addBox(chassis, DW, 0.05, DD + 0.06, 0, -DH / 2 + 0.025, 0, graphiteMat, 0.02);
  // corner standoffs (brass/gold)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addCyl(chassis, 0.02, DD + 0.06, sx * (DW / 2 - 0.03), sy * (DH / 2 - 0.03), 0, brassMat, "z", 10);
      addBox(chassis, 0.05, 0.05, 0.008, sx * (DW / 2 - 0.03), sy * (DH / 2 - 0.03), DD / 2 + 0.004, goldTrimMat, 0.002);
    }
  }

  // Movable panels (built on first use).
  const panels = new Map();
  function panelFor(kind) {
    if (panels.has(kind)) return panels.get(kind);
    const importMeta = {};
    // Lazy: panelMesh built here via import. But we already import panelMesh? No — we import from nordLayout only.
    // Build inline simple panel.
    const s = NORD_SLOTS["panel." + kind];
    const pk = PANEL_KINDS[kind];
    const m = new THREE.Group();
    const isGlass = kind === "top" || kind === "bottom";
    const base = isGlass ? glassMat : graphiteMat;
    const panel = addBox(m, s.size[0], s.size[1], s.size[2], s.pos[0], s.pos[1], s.pos[2], base, 0.01);
    // Torx screws
    const scCount = 8;
    for (let i = 0; i < scCount; i++) {
      const a = (i / scCount) * Math.PI * 2;
      const r = 0.3;
      addCyl(m, 0.011, s.size[2] * 0.6, Math.cos(a) * r, Math.sin(a) * r, s.pos[2] + s.size[2] / 2, screwMat, "z", 8);
    }
    if (pk.hinge) {
      addCyl(m, 0.016, s.size[1] * 0.9, s.pos[0] - s.size[0] / 2 - 0.018, 0, s.pos[2], brassMat, "z", 12);
    }
    if (pk.slide) {
      addBox(m, 0.03, s.size[1], 0.05, s.pos[0] + (pk.slide === "left" ? 0.035 : -0.035), 0, s.pos[2] - 0.02, graphiteMat, 0.01);
    }
    m.userData = { kind: "panel", panelType: kind };
    device.add(m);
    panels.set(kind, m);
    return m;
  }

  // Motherboard (center).
  const boardSlot = NORD_SLOTS["board.main"];
  const pcb = addBox(L_BOARD.group, boardSlot.size[0], boardSlot.size[1], boardSlot.size[2], boardSlot.pos[0], boardSlot.pos[1], boardSlot.pos[2], pcbMat, 0.02);
  pcb.name = "pcb";

  // Battery (bottom half).
  const batSlot = NORD_SLOTS["battery"];
  const battery = addBox(L_PARTS.group, batSlot.size[0], batSlot.size[1], batSlot.size[2], batSlot.pos[0], batSlot.pos[1], batSlot.pos[2], batteryMat, 0.01);
  battery.name = "battery";
  addBox(L_PARTS.group, batSlot.size[0] * 0.6, 0.015, 0.004, batSlot.pos[0], batSlot.pos[1], batSlot.pos[2] + batSlot.size[2] / 2 + 0.003, new THREE.MeshStandardMaterial({ color: 0x111 }));

  // Display (front face).
  const dispSlot = NORD_SLOTS["display"];
  const display = addBox(L_FRONT.group, dispSlot.size[0], dispSlot.size[1], dispSlot.size[2], dispSlot.pos[0], dispSlot.pos[1], dispSlot.pos[2], glassMat, 0.015);
  const oled = addBox(L_FRONT.group, dispSlot.size[0] * 0.92, dispSlot.size[1] * 0.92, 0.002, dispSlot.pos[0], dispSlot.pos[1], dispSlot.pos[2] + dispSlot.size[2] / 2 + 0.003, new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x0a0a0a }));

  // Main CPU chip (center).
  const cpuSlot = NORD_SLOTS["chip.cpu"];
  addBox(L_BOARD.group, cpuSlot.size[0], cpuSlot.size[1], cpuSlot.size[2], cpuSlot.pos[0], cpuSlot.pos[1], cpuSlot.pos[2], new THREE.MeshStandardMaterial({ color: 0x303338, metalness: 0.8 }), 0.01);
  addBox(L_BOARD.group, cpuSlot.size[0] * 0.5, cpuSlot.size[1] * 0.5, 0.01, cpuSlot.pos[0], cpuSlot.pos[1], cpuSlot.pos[2] + cpuSlot.size[2] / 2 + 0.012, new THREE.MeshStandardMaterial({ color: 0x202225, metalness: 0.6 }), 0.006);

  // PCB traces (flat Manhattan traces on board surface).
  const traces = new Map();
  function addTrace(portId, fromPos, toPos, kind = "data") {
    const color = kind === "pwr" ? 0xc9b068 : kind === "cool" ? 0xb87333 : 0xb0b3b8;
    const width = kind === "pwr" ? 0.018 : kind === "cool" ? 0.014 : 0.012;
    const ct = new CableTrace({ from: fromPos, to: toPos, type: kind, color, width, progress: 0 });
    ct.mesh.position.z = 0.045;
    L_TRACES.group.add(ct.mesh);
    traces.set(portId, ct);
    return ct;
  }
  // Draw some example traces across the PCB.
  const tracePairs = [
    [[-0.5, -0.8, 0.045], [-0.5, 0.8, 0.045], "data"],
    [[-0.5, -0.8, 0.045], [0.5, -0.8, 0.045], "pwr"],
    [[0, -0.9, 0.045], [0, 0.9, 0.045], "data"],
    [[-0.4, 0.7, 0.045], [0.4, 0.7, 0.045], "cool"],
  ];
  tracePairs.forEach(([a, b, kind], i) => {
    addTrace("trace:" + i, a, b, kind);
  });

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
    // Route each slot's partGroup into the right render layer.
    if (slotId.startsWith("panel.")) {
      // panels are added directly to device, not partGroup
    } else if (slotId.startsWith("power.")) L_POWER.group.attach(partGroup);
    else if (slotId.startsWith("cooling.")) L_COOL.group.attach(partGroup);
    else if (slotId === "board.main") L_BOARD.group.attach(partGroup);
    else if (slotId.startsWith("camera")) L_FRONT.group.attach(partGroup);
    else if (slotId === "display") L_FRONT.group.attach(partGroup);
    else if (slotId === "battery") L_POWER.group.attach(partGroup);
    else L_PARTS.group.attach(partGroup);
  }

  // ---------------- component art ----------------
  function makePart(def, slotId) {
    return buildComponent(def);
  }

  // LED material (used by status LED in front panel).
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x333333, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.4 });

  // Extra scene-local materials not in nordModelLoader (ports, LEDs, outline).
  const S = {
    chipTop: new THREE.MeshStandardMaterial({ color: 0x303338, metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9 }),
    graphiteLight: new THREE.MeshStandardMaterial({ color: 0x3b3d41, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.9 }),
    graphiteDark: new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0.5, roughness: 0.55, envMapIntensity: 0.6 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9fa3a8, metalness: 1, roughness: 0.25, envMapIntensity: 1 }),
    port: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, metalness: 0.4, roughness: 0.6 }),
    ledMat: new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x333333, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.4 }),
  };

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
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), S.port);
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
      if (["board", "cpu", "chip", "ram", "storage", "controller", "addon", "module", "connector"].includes(def.category)) {
        addPort(slotId + ":data", componentPortPos(slotId, "data"), "data");
      }
      if (def.coolPorts > 0) {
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
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10), graphiteMat);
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
      color: RARITY_COLOR[rarity] || 0xf0dfad, transparent: true, opacity: 0.55, depthWrite: false,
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
