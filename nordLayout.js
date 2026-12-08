// Physical layout of the NORD chassis in 3D.
// Slot ids are the same strings the backend stores in nord_build.slot_id.
// Units are arbitrary "device units": the chassis is ~1.55 x 2.45 x 0.42.

export const NORD_DEVICE = { width: 1.55, height: 2.45, depth: 0.42 };

export const NORD_SLOTS = {
  "board.main": { pos: [0, 0, 0.02], size: [1.22, 1.78, 0.035], kind: "board" },
  "compute.0": { pos: [-0.33, 0.6, 0.075], size: [0.4, 0.4, 0.07], kind: "compute" },
  "compute.1": { pos: [0.33, 0.6, 0.075], size: [0.4, 0.4, 0.07], kind: "compute" },
  "memory.0": { pos: [-0.5, 0.22, 0.075], size: [0.1, 0.5, 0.05], kind: "memory" },
  "memory.1": { pos: [-0.34, 0.22, 0.075], size: [0.1, 0.5, 0.05], kind: "memory" },
  "memory.2": { pos: [0.34, 0.22, 0.075], size: [0.1, 0.5, 0.05], kind: "memory" },
  "memory.3": { pos: [0.5, 0.22, 0.075], size: [0.1, 0.5, 0.05], kind: "memory" },
  "storage.0": { pos: [-0.4, -0.18, 0.075], size: [0.32, 0.16, 0.05], kind: "storage" },
  "storage.1": { pos: [0.4, -0.18, 0.075], size: [0.32, 0.16, 0.05], kind: "storage" },
  "power.0": { pos: [0, -0.72, -0.085], size: [0.86, 0.32, 0.15], kind: "power" },
  "cooling.0": { pos: [-0.38, -0.52, 0.11], size: [0.32, 0.26, 0.12], kind: "cooling" },
  "cooling.1": { pos: [0.38, -0.52, 0.11], size: [0.32, 0.26, 0.12], kind: "cooling" },
  "controller.0": { pos: [0, -0.05, 0.075], size: [0.3, 0.22, 0.05], kind: "controller" },
  "addon.0": { pos: [-0.33, -0.4, 0.075], size: [0.26, 0.22, 0.05], kind: "addon" },
  "addon.1": { pos: [0.33, -0.4, 0.075], size: [0.26, 0.22, 0.05], kind: "addon" },
  "module.0": { pos: [0, 0.82, 0.075], size: [0.26, 0.12, 0.05], kind: "module" },
};

export function slotLayout(id) {
  return NORD_SLOTS[id] || null;
}

// Port nub position for an installed component.
export function componentPortPos(slotId, kind) {
  const s = NORD_SLOTS[slotId];
  if (!s) return [0, 0, 0];
  const [x, y, z] = s.pos;
  const [w, h] = s.size;
  if (kind === "pwr") return [x - w * 0.5 - 0.035, y - h * 0.3, z];
  if (kind === "data") return [x + w * 0.5 + 0.035, y, z];
  return [x, y + h * 0.5 + 0.035, z];
}

// Hub socket position. Hubs run along the chassis edges.
export function hubPortPos(kind, index, total) {
  const n = Math.max(total, 1);
  const t = n === 1 ? 0 : index / (n - 1) - 0.5; // -0.5..0.5
  if (kind === "data") return [0.655, t * 1.5 + 0.05, 0.045];
  if (kind === "pwr") return [t * 0.9, -0.89, -0.085];
  return [t * 1.0, 0.99, -0.05];
}

// A cable that bows out of the chassis instead of cutting through the boards.
export function cableControlPoints(a, b) {
  const mid = [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    Math.max(a[2], b[2]) + 0.11,
  ];
  return [
    [a[0], a[1], a[2]],
    [a[0] * 0.9 + mid[0] * 0.1, a[1] * 0.9 + mid[1] * 0.1, a[2] + 0.04],
    mid,
    [b[0] * 0.9 + mid[0] * 0.1, b[1] * 0.9 + mid[1] * 0.1, b[2] + 0.04],
    [b[0], b[1], b[2]],
  ];
}
