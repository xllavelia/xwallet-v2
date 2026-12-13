// Physical layout of the NORD smartphone chassis in 3D.
// Slot ids match what the backend stores in nord_build.slot_id.
// Units: 1 unit ≈ 1 cm. Phone ≈ 75 × 155 × 8 mm, scaled up for visibility.

export const NORD_DEVICE = { width: 1.55, height: 2.45, depth: 0.42 };

export const RARITY_COLOR = {
  common: 0x3a3c40, uncommon: 0x4a4d52, rare: 0x6a6f76,
  epic: 0x8a8270, legendary: 0xb9a46a, mythic: 0xf0dfad,
};

export const PANEL_KINDS = {
  back:   { hinge: "left",  openZ: 0.6,  openY: 0   },
  left:   { slide: "left",  openX: -0.9, openY: 0   },
  right:  { slide: "right", openX: 0.9,  openY: 0   },
  top:    { magnet: true,   openZ: 0.45, openY: -0.35 },
  bottom: { magnet: true,   openZ: 0.45, openY: 0.35 },
};

export const NORD_SLOTS = {
  "panel.back":   { pos: [0, 0, -0.22],   size: [1.45, 2.35, 0.025], kind: "panel", panelType: "back" },
  "panel.left":   { pos: [-0.725, 0, 0],  size: [0.025, 2.35, 0.38], kind: "panel", panelType: "left" },
  "panel.right":  { pos: [0.725, 0, 0],   size: [0.025, 2.35, 0.38], kind: "panel", panelType: "right" },
  "panel.top":    { pos: [0, 1.175, 0.2], size: [1.45, 0.025, 0.34], kind: "panel", panelType: "top" },
  "panel.bottom": { pos: [0, -1.175, 0.2],size: [1.45, 0.025, 0.34], kind: "panel", panelType: "bottom" },
  "board.main":   { pos: [0, 0, 0],       size: [1.32, 2.12, 0.035], kind: "board" },
  "battery":      { pos: [0, -0.62, 0.06], size: [1.15, 0.72, 0.05],  kind: "battery" },
  "display":      { pos: [0, 0, 0.185],    size: [1.42, 2.3, 0.03],   kind: "display" },
  "camera.main":  { pos: [0.5, 0.98, 0.07], size: [0.17, 0.17, 0.09],  kind: "camera" },
  "camera.selfie":{ pos: [0, 1.12, 0.19],  size: [0.11, 0.07, 0.05],  kind: "camera" },
  "chip.cpu":     { pos: [0, 0.18, 0.045], size: [0.3, 0.3, 0.04],    kind: "chip" },
  "chip.gpu":     { pos: [-0.42, -0.12, 0.045], size: [0.22, 0.22, 0.035], kind: "chip" },
  "ram.0":        { pos: [0.42, 0.65, 0.045], size: [0.13, 0.42, 0.03], kind: "ram" },
  "ram.1":        { pos: [0.3, 0.65, 0.045], size: [0.13, 0.42, 0.03], kind: "ram" },
  "storage.0":    { pos: [-0.42, -0.65, 0.045], size: [0.26, 0.13, 0.035], kind: "storage" },
  "cooling":      { pos: [0, -0.92, 0.08], size: [0.62, 0.22, 0.06],  kind: "cooling" },
  "connector":    { pos: [0, -1.08, 0.05], size: [0.2, 0.07, 0.04],   kind: "connector" },
  "module.0":     { pos: [0, 0.72, 0.045], size: [0.28, 0.14, 0.035], kind: "module" },
};

export function slotLayout(id) {
  return NORD_SLOTS[id] || null;
}

export function panelKind(panelType) {
  return PANEL_KINDS[panelType] || {};
}

export function componentPortPos(slotId, kind) {
  const s = NORD_SLOTS[slotId];
  if (!s) return [0, 0, 0];
  const [x, y, z] = s.pos;
  const [w, h] = s.size;
  if (kind === "pwr") return [x - w * 0.5 - 0.03, y, z + 0.02];
  if (kind === "data") return [x + w * 0.5 + 0.03, y, z + 0.02];
  return [x, y - h * 0.5 - 0.03, z + 0.02];
}

export function hubPortPos(kind, index, total) {
  const n = Math.max(total, 1);
  const t = n === 1 ? 0 : index / (n - 1) - 0.5;
  if (kind === "data") return [0.74, t * 2.0 + 0.05, 0.24];
  if (kind === "pwr") return [t * 1.1, -1.22, -0.085];
  return [t * 1.2, 1.22, 0.24];
}

export function cableControlPoints(a, b) {
  const mid = [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    Math.max(a[2], b[2]) + 0.14,
  ];
  return [
    [a[0], a[1], a[2]],
    [a[0] * 0.85 + mid[0] * 0.15, a[1] * 0.85 + mid[1] * 0.15, a[2] + 0.05],
    mid,
    [b[0] * 0.85 + mid[0] * 0.15, b[1] * 0.85 + mid[1] * 0.15, b[2] + 0.05],
    [b[0], b[1], b[2]],
  ];
}
