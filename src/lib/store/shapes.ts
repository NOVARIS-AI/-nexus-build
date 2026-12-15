// Part-building helpers. Dimensions are real sizes in game units; `y` is the
// bottom of the shape (except `ball`, whose y is its centre).

import { composeEuler } from "../engine/math.ts";
import { SHAPE_EXTENTS, worldAabb, type Vec3 } from "../engine/sceneDocument.ts";
import { MAX_PARTS, type StoreItem, type StorePart } from "./types.ts";

type Opt = { tint?: boolean; rot?: Vec3 };
const part = (shape: StorePart["shape"], position: Vec3, scale: Vec3, color: string, o: Opt = {}): StorePart =>
  ({ shape, position, scale, rotation: o.rot ?? [0, 0, 0], color, ...(o.tint ? { tint: true } : {}) });

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, o?: Opt) =>
  part("box", [x, y + h / 2, z], [w, h, d], color, o);
export const cyl = (r: number, h: number, x: number, y: number, z: number, color: string, o?: Opt) =>
  part("cylinder", [x, y + h / 2, z], [r / 0.55, h / 1.2, r / 0.55], color, o);
export const cone = (r: number, h: number, x: number, y: number, z: number, color: string, o?: Opt) =>
  part("cone", [x, y + h / 2, z], [r / 0.7, h / 1.4, r / 0.7], color, o);
export const ball = (r: number, x: number, yCenter: number, z: number, color: string, o?: Opt & { squash?: Vec3 }) => {
  const k = r / 0.65, s = o?.squash ?? [1, 1, 1];
  return part("sphere", [x, yCenter, z], [k * s[0], k * s[1], k * s[2]], color, o);
};
export const ring = (R: number, x: number, yCenter: number, z: number, color: string, o?: Opt) =>
  part("torus", [x, yCenter, z], [R / 0.55, R / 0.55, R / 0.55], color, o);
export const slab = (w: number, d: number, x: number, y: number, z: number, color: string, o?: Opt) =>
  part("plane", [x, y, z], [w / 1.5, d / 1.5, 1], color, { rot: [-Math.PI / 2, 0, 0], ...o });

// Wheel: a cylinder lying on its side (axis along X).
export const wheel = (r: number, w: number, x: number, z: number, color = "#1f2328") =>
  part("cylinder", [x, r, z], [r / 0.55, w / 1.2, r / 0.55], color, { rot: [0, 0, Math.PI / 2] });

// Disc standing upright, facing +Z (coins, shields).
export const disc = (r: number, t: number, x: number, yCenter: number, z: number, color: string, o?: Opt) =>
  part("cylinder", [x, yCenter, z], [r / 0.55, t / 1.2, r / 0.55], color, { rot: [Math.PI / 2, 0, 0], ...o });

export const tilt = (p: StorePart, rot: Vec3): StorePart => ({ ...p, rotation: composeEuler(rot, p.rotation) });

export function scaleParts(parts: StorePart[], k: number): StorePart[] {
  return parts.map((p) => ({
    ...p,
    position: [p.position[0] * k, p.position[1] * k, p.position[2] * k],
    scale: [p.scale[0] * k, p.scale[1] * k, p.scale[2] * k],
  }));
}

export function measure(parts: StorePart[]): { size: StoreItem["size"]; footprint: number } {
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const b = worldAabb({ shape: p.shape, transform: { position: p.position, rotation: p.rotation, scale: p.scale } });
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); }
  }
  const size = { w: max[0] - min[0], h: max[1] - min[1], d: max[2] - min[2] };
  return { size, footprint: Math.max(0.4, (Math.max(size.w, size.d) / 2) * 1.1) };
}

// "#fff" -> "#ffffff"; anything that is not a hex colour becomes a neutral grey.
export function normalizeColor(c: unknown): string {
  if (typeof c !== "string") return "#9a9a9a";
  const m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(c.trim());
  if (!m) return "#9a9a9a";
  const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1];
  return "#" + h.toLowerCase();
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export { SHAPE_EXTENTS, MAX_PARTS };
