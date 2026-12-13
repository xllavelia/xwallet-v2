import * as THREE from "three";
import { RARITY_COLOR, slotLayout, panelKind } from "./nordLayout.js";

const GOLD = 0xc9b068;
const GRAPHITE = 0x1a1b1d;
const SILVER = 0xb0b3b8;
const COPPER = 0xb87333;

const matCache = {};
export function clearModelCache() {
  Object.values(matCache).forEach((m) => m.dispose());
  Object.keys(matCache).forEach((k) => delete matCache[k]);
}

function mat(name, props) {
  if (matCache[name]) return matCache[name];
  const m = new THREE.MeshStandardMaterial({ color: GRAPHITE, roughness: 0.45, metalness: 0.6, ...props });
  m.name = name;
  matCache[name] = m;
  return m;
}

export const graphiteMat = mat("graphite");
export const goldTrimMat = mat("goldTrim", { color: GOLD, metalness: 0.85, roughness: 0.25 });
export const glassMat = mat("glass", { color: 0x111111, metalness: 0.05, roughness: 0.12, transparent: true, opacity: 0.85 });
export const pcbMat = mat("pcb", { color: 0x101214, roughness: 0.5, metalness: 0.3 });
export const traceMat = (color) => mat("trace-" + color, { color, metalness: 0.9, roughness: 0.15 });
export const batteryMat = mat("battery", { color: 0x161618, roughness: 0.55, metalness: 0.45 });
export const brassMat = mat("brass", { color: 0xc9a227, metalness: 0.9, roughness: 0.3 });
export const screwMat = mat("screw", { color: 0x4a4d52, metalness: 0.95, roughness: 0.2 });

export function hexToThree(hex) { return new THREE.Color(hex); }

function box(w, h, d, material) {
  const g = new THREE.BoxGeometry(w, h, d);
  return new THREE.Mesh(g, material);
}

export function chassisGroup() {
  const g = new THREE.Group();
  const shell = box(NORD_DEVICE.width + 0.02, NORD_DEVICE.height + 0.02, NORD_DEVICE.depth, graphiteMat);
  g.add(shell);
  return g;
}

// Movable panel. panelType: back (hinge), left/right (slide), top/bottom (magnet glass).
export function panelMesh(panelType, open = 0) {
  const s = slotLayout("panel." + panelType);
  const kind = panelKind(panelType);
  const m = new THREE.Group();
  const isGlass = panelType === "top" || panelType === "bottom";
  const base = isGlass ? glassMat : graphiteMat;
  const panel = box(s.size[0], s.size[1], s.size[2], base);
  panel.position.set(s.pos[0], s.pos[1], s.pos[2]);
  m.add(panel);

  // Torx screws around panel edge.
  const screwCount = 8;
  for (let i = 0; i < screwCount; i++) {
    const a = (i / screwCount) * Math.PI * 2;
    const r = 0.32;
    const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, s.size[2] * 0.6, 8), screwMat);
    sc.position.set(sx, sy, s.pos[2] + (s.size[2] / 2));
    sc.rotation.x = Math.PI / 2;
    m.add(sc);
  }

  if (kind.hinge) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, s.size[1] * 0.9, 12), brassMat);
    hinge.position.set(s.pos[0] - s.size[0] / 2 - 0.02, 0, s.pos[2]);
    hinge.rotation.z = Math.PI / 2;
    m.add(hinge);
  }
  if (kind.slide) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, s.size[1], 0.05), graphiteMat);
    rail.position.set(s.pos[0] + (kind.slide === "left" ? 0.04 : -0.04), 0, s.pos[2] - 0.02);
    m.add(rail);
  }
  return m;
}

// ---------- CableTrace: flat rectangular PCB trace, Manhattan routing, vias ----------
export class CableTrace {
  constructor({ from, to, type = "data", color = SILVER, width = 0.012 }) {
    this.from = from; this.to = to; this.type = type;
    this.color = color; this.width = width;
    this.mesh = new THREE.Group();
    this.progress = 0; // 0..1 draw animation
    this.build();
  }
  build() {
    const pts = this.manhattanPoints();
    // draw animation: only show up to progress
    const n = Math.floor(pts.length * this.progress) + 1;
    const visible = pts.slice(0, n);
    for (let i = 0; i < visible.length - 1; i++) {
      const a = visible[i], b = visible[i + 1];
      const seg = new THREE.Group();
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 0.001) continue;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, this.width, 0.006), traceMat(this.color));
      m.position.set(mid[0], mid[1], mid[2]);
      // aim along segment
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      if (Math.abs(dir.dot(up)) > 0.999) up.set(1, 0, 0);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
      seg.add(m);
      this.mesh.add(seg);
    }
    // vias at joints
    if (n > 1) {
      visible.slice(1, n - 1).forEach((p) => {
        const via = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.016, 16), traceMat(this.color));
        via.position.set(p[0], p[1], p[2]);
        via.rotation.x = Math.PI / 2;
        this.mesh.add(via);
      });
    }
  }
  manhattanPoints() {
    const [x1, y1, z1] = this.from;
    const [x2, y2, z2] = this.to;
    // Z up first, then X, then Y (Manhattan)
    return [
      [x1, y1, z1], [x1, y1, z2], [x2, y1, z2], [x2, y2, z2],
    ];
  }
  setProgress(p) {
    this.progress = Math.max(0, Math.min(1, p));
    // rebuild visible portion
    while (this.mesh.children.length) this.mesh.remove(this.mesh.children[0]);
    this.build();
  }
}

// ---------- BraidedCable: external braided cable with Bezier sag ----------
export class BraidedCable {
  constructor({ from, to, type = "pwr" }) {
    this.from = from; this.to = to; this.type = type;
    const color = type === "pwr" ? GOLD : type === "data" ? SILVER : COPPER;
    this.mesh = new THREE.Group();
    this.build(color);
  }
  build(color) {
    const cp = [this.from[0], this.from[1], this.from[2],
      (this.from[0] + this.to[0]) / 2, (this.from[1] + this.to[1]) / 2, Math.max(this.from[2], this.to[2]) + 0.18,
      this.to[0], this.to[1], this.to[2]];
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(cp[0], cp[1], cp[2]),
      new THREE.Vector3(cp[3], cp[4], cp[5]),
      new THREE.Vector3(cp[3], cp[4], cp[5]),
      new THREE.Vector3(cp[6], cp[7], cp[8])
    );
    const pts = curve.getPoints(24);
    const radius = this.type === "pwr" ? 0.014 : 0.009;
    const tube = new THREE.TubeGeometry(curve, 24, radius, 16, false);
    const mat = traceMat(color);
    const cable = new THREE.Mesh(tube, mat);
    this.mesh.add(cable);
    // strain relief caps
    [this.from, this.to].forEach((p) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.6, radius * 1.6, 0.05, 12), graphiteMat);
      cap.position.set(p[0], p[1], p[2]);
      this.mesh.add(cap);
    });
  }
}

function screws(mesh, count, r, zOffset) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.015, 6), screwMat);
    sc.position.set(Math.cos(a) * r, Math.sin(a) * r, zOffset);
    sc.rotation.x = Math.PI / 2;
    mesh.add(sc);
  }
}

export function genBoard(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pcbMat);
  board.position.z = d / 2;
  g.add(board);
  [0.5, -0.5].forEach((x) => [0.7, -0.7].forEach((y) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), brassMat);
    st.position.set(x, y, -0.025);
    g.add(st);
  }));
  const sock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.012), new THREE.MeshStandardMaterial({ color: 0x222 }));
  sock.position.set(0, 0, d / 2 + 0.006);
  g.add(sock);
  const lev = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.01), screwMat);
  lev.position.set(0.14, 0, d / 2 + 0.018);
  g.add(lev);
  [ -0.35, 0.35 ].forEach((x) => {
    const vrm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.006), graphiteMat);
    vrm.position.set(x, -0.55, d / 2 + 0.004);
    g.add(vrm);
  });
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.02, h * 0.5, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  fingers.position.set(w / 2 - 0.02, 0, d / 2);
  g.add(fingers);
  return g;
}

export function genCpu(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const ihs = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.7, d * 0.5), new THREE.MeshStandardMaterial({ color: 0x333, metalness: 0.7 }));
  ihs.position.z = d / 2;
  g.add(ihs);
  const sub = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.4), graphiteMat);
  sub.position.z = d / 2 + d * 0.25;
  g.add(sub);
  const paste = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, h * 0.65, 0.003), new THREE.MeshStandardMaterial({ color: 0x8a6d3b }));
  paste.position.z = d / 2 + d * 0.48;
  g.add(paste);
  const br = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, h * 0.85, 0.02), screwMat);
  br.position.set(0, 0, d / 2 + d * 0.55);
  g.add(br);
  return g;
}

export function genChip(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const die = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h * 0.5, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
  die.position.z = d / 2;
  g.add(die);
  const sub = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.6), graphiteMat);
  sub.position.z = d / 2;
  g.add(sub);
  [ -0.12, 0.12 ].forEach((x) => {
    const hbm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, d * 0.5), new THREE.MeshStandardMaterial({ color: 0x222 }));
    hbm.position.set(x, 0, d / 2);
    g.add(hbm);
  });
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.015, h * 0.7, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  fin.position.set(w / 2 - 0.01, 0, d / 2);
  g.add(fin);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), screwMat));
  return g;
}

export function genRam(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), pcbMat);
  pcb.position.z = d / 2;
  g.add(pcb);
  [ -0.045, 0.045 ].forEach((x) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.02, h * 0.35, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x111 }));
    c.position.set(x, 0, d / 2);
    g.add(c);
  });
  const con = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  con.position.set(0, -h / 2 - 0.01, d / 2);
  g.add(con);
  [ -h / 2, h / 2 ].forEach((y) => {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.02), brassMat);
    clip.position.set(0, y, d / 2 + 0.03);
    g.add(clip);
  });
  return g;
}

export function genStorage(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), pcbMat);
  pcb.position.z = d / 2;
  g.add(pcb);
  [ -0.08, 0.08 ].forEach((x) => {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x161618 }));
    n.position.set(x, 0, d / 2);
    g.add(n);
  });
  const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x222 }));
  ctrl.position.set(0, h / 2 - 0.04, d / 2);
  g.add(ctrl);
  const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 8), screwMat);
  scr.position.set(w / 2 - 0.02, h / 2 - 0.02, d / 2 + 0.02);
  scr.rotation.x = Math.PI / 2;
  g.add(scr);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.012, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  fin.position.set(0, -h / 2 - 0.01, d / 2);
  g.add(fin);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h * 0.8, 0.01), new THREE.MeshStandardMaterial({ color: 0x5a5a5a, transparency: 0.6 }));
  pad.position.z = d / 2 + 0.026;
  g.add(pad);
  return g;
}

export function genPsu(def) {
  case_.position.z = d / 2;
  g.add(case_);
  const grill = new THREE.Mesh(new THREE.RingGeometry(w * 0.25, w * 0.35, 24), screwMat);
  grill.position.set(0, -h / 2 + 0.06, d / 2 + 0.001);
  grill.rotation.x = Math.PI / 2;
  g.add(grill);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.006, 16), screwMat);
  hub.position.set(0, -h / 2 + 0.06, d / 2 + 0.007);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), new THREE.MeshStandardMaterial({ color: 0x333 }));
  port.position.set(w / 2 - 0.04, 0, d / 2 + 0.011);
  g.add(port);
  return g;
}

export function genCooling(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.7), new THREE.MeshStandardMaterial({ color: 0x888, metalness: 0.8, roughness: 0.2 }));
  fin.position.z = d / 2;
  g.add(fin);
  [ -0.12, 0, 0.12 ].forEach((x) => {
    const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, h * 0.6, 12), new THREE.MeshStandardMaterial({ color: COPPER, metalness: 0.9 }));
    hp.position.set(x, 0, d / 2 + 0.04);
    hp.rotation.z = Math.PI / 2;
    g.add(hp);
  });
  screws(g, 4, 0.2, d / 2 + 0.04);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.35, w * 0.35, 0.02, 24), screwMat);
  fan.position.set(0, 0, d / 2 + 0.075);
  g.add(fan);
  const paste = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.7, 0.003), new THREE.MeshStandardMaterial({ color: 0x8a6d3b }));
  paste.position.z = d / 2 + 0.076;
  g.add(paste);
  return g;
}

export function genController(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), pcbMat);
  pcb.position.z = d / 2;
  g.add(pcb);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x222 }));
  chip.position.set(0, 0, d / 2);
  g.add(chip);
  const cache = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, d * 0.4), graphiteMat);
  cache.position.set(0.07, 0.07, d / 2);
  g.add(cache);
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), batteryMat);
  bat.position.set(-0.07, 0.07, d / 2 + 0.02);
  g.add(bat);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.012, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  fin.position.set(0, -h / 2 - 0.01, d / 2);
  g.add(fin);
  return g;
}

export function genAddon(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), pcbMat);
  pcb.position.z = d / 2;
  g.add(pcb);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.012, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  fin.position.set(0, -h / 2 - 0.01, d / 2);
  g.add(fin);
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x222 }));
  port.position.set(w / 2 - 0.02, 0, d / 2 + 0.011);
  g.add(port);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshStandardMaterial({ color: 0x39d98a, emissive: 0x39d98a }));
  led.position.set(w / 2 - 0.02, 0.03, d / 2 + 0.012);
  g.add(led);
  const br = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), screwMat);
  g.add(br);
  return g;
}

export function genModule(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), pcbMat);
  pcb.position.z = d / 2;
  g.add(pcb);
  [ -w / 2 + 0.02, w / 2 - 0.02 ].forEach((x) => {
    const conn = new THREE.Mesh(new THREE.BoxGeometry(0.02, h * 0.6, 0.01), new THREE.MeshStandardMaterial({ color: 0x333 }));
    conn.position.set(x, 0, d / 2 + 0.006);
    g.add(conn);
  });
  const comp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, d * 0.4), new THREE.MeshStandardMaterial({ color: 0x222 }));
  comp.position.set(0, 0, d / 2);
  g.add(comp);
  return g;
}

export function genConnector(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const header = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.6), new THREE.MeshStandardMaterial({ color: 0x333 }));
  header.position.z = d / 2;
  g.add(header);
  for (let i = 0; i < 5; i++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.02, 8), brassMat);
    pin.position.set(-w / 2 + 0.02 + i * 0.03, 0, d / 2 + 0.031);
    pin.rotation.x = Math.PI / 2;
    g.add(pin);
  }
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.01), graphiteMat);
  key.position.set(0, h / 2 - 0.015, d / 2 + 0.031);
  g.add(key);
  return g;
}

export function genHub(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), graphiteMat);
  body.position.z = d / 2;
  g.add(body);
  [ -w / 2 + 0.03, w / 2 - 0.03 ].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), new THREE.MeshStandardMaterial({ color: 0x222 }));
    p.position.set(x, 0, d / 2 + 0.026);
    g.add(p);
  });
  return g;
}

export function genBattery(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const cell = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), batteryMat);
  cell.position.z = d / 2;
  g.add(cell);
  const lab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.02, 0.004), new THREE.MeshStandardMaterial({ color: 0x111 }));
  lab.position.set(0, 0, d / 2 + 0.026);
  g.add(lab);
  const flex = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 0.02, 0.003), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  flex.position.set(0, -h / 2 - 0.012, d / 2);
  g.add(flex);
  return g;
}

export function genDisplay(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.5), glassMat);
  panel.position.z = d / 2;
  g.add(panel);
  const oled = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.92, 0.002), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x0a0a0a }));
  oled.position.z = d / 2 + 0.003;
  g.add(oled);
  const flex = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.03, 0.004), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.9 }));
  flex.position.set(0, -h / 2 - 0.017, d / 2 + 0.026);
  g.add(flex);
  return g;
}

export function genCamera(def) {
  const g = new THREE.Group();
  const [w, h, d] = slotLayout(def.slotId).size;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.45, d * 0.6, 24), new THREE.MeshStandardMaterial({ color: 0x111, metalness: 0.9 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.z = d / 2;
  g.add(lens);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.4, w * 0.4, 0.006, 24), glassMat);
  glass.rotation.x = Math.PI / 2;
  glass.position.z = d / 2 + d * 0.31;
  g.add(glass);
  const module = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.4), graphiteMat);
  module.position.z = d / 2 + d * 0.34;
  g.add(module);
  return g;
}

export const COMPONENT_GENERATORS = {
  board: genBoard, cpu: genCpu, chip: genChip, ram: genRam, storage: genStorage,
  psu: genPsu, cooling: genCooling, controller: genController, addon: genAddon,
  module: genModule, connector: genConnector, hub: genHub, battery: genBattery,
  display: genDisplay, camera: genCamera,
};

export function buildComponent(def) {
  const Gen = COMPONENT_GENERATORS[def.category] || genBoard;
  const m = Gen(def);
  const rc = RARITY_COLOR[def.rarity] || RARITY_COLOR.common;
  m.userData = { def, rarityColor: rc, rarity: def.rarity };
  return m;
}