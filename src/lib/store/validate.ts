import { MAX_PARTS, STORE_CATEGORIES, type StoreItem } from "./types.ts";

// Items read back from browser storage are untrusted: check the shape before use.
export function validateUserItem(value: unknown): value is StoreItem {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<StoreItem>;
  if (typeof v.id !== "string" || typeof v.name !== "string" || !v.name.trim()) return false;
  if (!STORE_CATEGORIES.some((c) => c.id === v.category)) return false;
  if (!Array.isArray(v.parts) || !v.parts.length || v.parts.length > MAX_PARTS) return false;
  const num3 = (a: unknown) => Array.isArray(a) && a.length === 3 && a.every((n) => typeof n === "number" && Number.isFinite(n));
  const shapes = ["box", "sphere", "cylinder", "cone", "torus", "plane"];
  if (!v.parts.every((p) => p && shapes.includes(p.shape) && num3(p.position) && num3(p.scale) && num3(p.rotation) && /^#[0-9a-f]{6}$/i.test(p.color))) return false;
  if (!v.size || ![v.size.w, v.size.h, v.size.d, v.footprint].every((n) => typeof n === "number" && Number.isFinite(n))) return false;
  return Array.isArray(v.tags) && typeof v.description === "string";
}
