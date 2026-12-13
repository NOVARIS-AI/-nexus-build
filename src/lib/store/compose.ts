// AI game composer. A description becomes a *plan* (which store items to use,
// how to edit them, which new items to invent, and roughly where they go);
// the plan becomes a scene. The AI only ever produces the plan, and every plan
// is validated here, so a bad model answer can never break the editor.

import { BEHAVIORS, type Behavior, type Vec3 } from "../engine/sceneDocument.ts";
import { apply3, composeEuler, eulerXYZ } from "../engine/math.ts";
import type { SceneObject, WorldPlan } from "../worldGeneration.ts";
import { bestMatch, searchStore, tokenize } from "./library.ts";
import { measure, normalizeColor, round2, scaleParts, slug } from "./shapes.ts";
import { MAX_PARTS, STORE_CATEGORIES, type StoreCategory, type StoreItem, type StorePart } from "./types.ts";

export const MAX_SCENE_PARTS = 700;
export const ZONES = ["road", "roadside", "onroad", "scatter", "center", "edge", "ring"] as const;
export type Zone = (typeof ZONES)[number];
export type Lighting = "day" | "sunset" | "night";

export type Edit = { tint?: string; scale?: number; rename?: string; behavior?: Behavior | "none" };
export type Placement = { itemId: string; count: number; zone: Zone; edit?: Edit };
export type NewItemSpec = { name: string; category: StoreCategory; description: string; parts: StorePart[]; count: number; zone: Zone; behavior?: Behavior };
export type ComposePlan = { title: string; lighting: Lighting; placements: Placement[]; creates: NewItemSpec[] };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const isCategory = (c: unknown): c is StoreCategory => STORE_CATEGORIES.some((x) => x.id === c);

// ------------------------------------------------------------ editing items
export function deriveItem(base: StoreItem, edit: Edit, source: StoreItem["source"] = "ai"): StoreItem {
  let parts = base.parts.map((p) => ({ ...p }));
  if (edit.tint) {
    const tint = normalizeColor(edit.tint);
    const flagged = parts.some((p) => p.tint);
    if (flagged) parts = parts.map((p) => (p.tint ? { ...p, color: tint } : p));
    else {
      // No part is marked as the main colour: recolour the biggest one.
      let big = 0;
      parts.forEach((p, i) => { if (p.scale[0] * p.scale[1] * p.scale[2] > parts[big].scale[0] * parts[big].scale[1] * parts[big].scale[2]) big = i; });
      parts[big] = { ...parts[big], color: tint };
    }
  }
  if (edit.scale && Math.abs(edit.scale - 1) > 0.001) parts = scaleParts(parts, clamp(edit.scale, 0.2, 4));
  const { size, footprint } = measure(parts);
  const behavior = edit.behavior === "none" ? undefined : edit.behavior ?? base.behavior;
  const name = edit.rename?.trim().slice(0, 60) || base.name;
  return {
    ...base, id: base.id + "~" + slug([edit.tint ?? "", edit.scale ?? "", edit.rename ?? "", edit.behavior ?? ""].join("-") || "edit"),
    name, parts, behavior, source, derivedFrom: base.derivedFrom ?? base.id,
    size: { w: round2(size.w), h: round2(size.h), d: round2(size.d) }, footprint: round2(footprint),
    license: base.license,
  };
}

// Untrusted shape lists (from the AI) are clamped into the engine's limits.
export function sanitizeParts(raw: unknown): StorePart[] {
  if (!Array.isArray(raw)) return [];
  const shapes = ["box", "sphere", "cylinder", "cone", "torus", "plane"];
  const vec = (v: unknown, fb: Vec3, lo: Vec3, hi: Vec3): Vec3 =>
    Array.isArray(v) && v.length === 3 ? (v.map((n, i) => (typeof n === "number" && Number.isFinite(n) ? clamp(n, lo[i], hi[i]) : fb[i])) as Vec3) : fb;
  return raw.slice(0, MAX_PARTS).flatMap((r) => {
    if (!r || typeof r !== "object") return [];
    const p = r as Record<string, unknown>;
    if (!shapes.includes(String(p.shape))) return [];
    return [{
      shape: p.shape as StorePart["shape"], position: vec(p.position, [0, 0.5, 0], [-8, -1, -8], [8, 14, 8]), scale: vec(p.scale, [1, 1, 1], [0.05, 0.05, 0.05], [12, 12, 12]),
      rotation: vec(p.rotation, [0, 0, 0], [-6.3, -6.3, -6.3], [6.3, 6.3, 6.3]), color: normalizeColor(p.color), ...(p.tint === true ? { tint: true } : {}),
    }];
  });
}

export function itemFromSpec(spec: NewItemSpec, existing: Set<string>): StoreItem {
  const parts = spec.parts;
  // Ground the item: lift or drop it so its lowest point sits on y = 0.
  const lowest = Math.min(...parts.map((p) => p.position[1] - (p.shape === "plane" ? 0 : (p.scale[1] * 0.5) * (p.shape === "sphere" ? 1.3 : p.shape === "torus" ? 1.46 : p.shape === "cylinder" ? 1.2 : p.shape === "cone" ? 1.4 : 1))));
  const grounded = Number.isFinite(lowest) ? parts.map((p) => ({ ...p, position: [p.position[0], p.position[1] - lowest, p.position[2]] as Vec3 })) : parts;
  const { size, footprint } = measure(grounded);
  let id = "ai-" + spec.category + "-" + slug(spec.name), n = 2;
  while (existing.has(id)) id = "ai-" + spec.category + "-" + slug(spec.name) + "-" + n++;
  existing.add(id);
  return {
    id, name: spec.name, category: spec.category, tags: [...new Set([spec.category, ...tokenize(spec.name + " " + spec.description)])].slice(0, 12), description: spec.description,
    parts: grounded, behavior: spec.behavior, source: "ai", license: "Created for you by Nexus AI (yours to use in your games)",
    size: { w: round2(size.w), h: round2(size.h), d: round2(size.d) }, footprint: round2(footprint),
  };
}

// ------------------------------------------------------- plan validation
export function validateComposePlan(raw: unknown, library: StoreItem[]): { plan: ComposePlan | null; notes: string[] } {
  const notes: string[] = [];
  if (!raw || typeof raw !== "object") return { plan: null, notes: ["Plan was not an object."] };
  const r = raw as Record<string, unknown>;
  const ids = new Set(library.map((i) => i.id));
  const zone = (z: unknown, fb: Zone): Zone => (ZONES.includes(z as Zone) ? (z as Zone) : fb);
  const placements: Placement[] = [];
  for (const p of Array.isArray(r.placements) ? r.placements.slice(0, 40) : []) {
    if (!p || typeof p !== "object") continue;
    const q = p as Record<string, unknown>;
    if (typeof q.itemId !== "string" || !ids.has(q.itemId)) { notes.push("Skipped an item that is not in the store."); continue; }
    const e = q.edit && typeof q.edit === "object" ? (q.edit as Record<string, unknown>) : {};
    const edit: Edit = {};
    if (typeof e.tint === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.tint)) edit.tint = normalizeColor(e.tint);
    if (typeof e.scale === "number" && Number.isFinite(e.scale)) edit.scale = clamp(e.scale, 0.3, 3);
    if (typeof e.rename === "string" && e.rename.trim()) edit.rename = e.rename.trim().slice(0, 60);
    if (e.behavior === "none" || BEHAVIORS.includes(e.behavior as Behavior)) edit.behavior = e.behavior as Edit["behavior"];
    placements.push({ itemId: q.itemId, count: clamp(Math.round(Number(q.count) || 1), 1, 30), zone: zone(q.zone, "scatter"), ...(Object.keys(edit).length ? { edit } : {}) });
  }
  const creates: NewItemSpec[] = [];
  for (const c of Array.isArray(r.creates) ? r.creates.slice(0, 8) : []) {
    if (!c || typeof c !== "object") continue;
    const q = c as Record<string, unknown>;
    const parts = sanitizeParts(q.parts);
    if (parts.length < 2 || typeof q.name !== "string" || !q.name.trim()) { notes.push("Skipped a new item with too few parts."); continue; }
    creates.push({
      name: q.name.trim().slice(0, 60), category: isCategory(q.category) ? q.category : "prop", description: typeof q.description === "string" ? q.description.slice(0, 200) : q.name.trim(),
      parts, count: clamp(Math.round(Number(q.count) || 1), 1, 12), zone: zone(q.zone, "scatter"), behavior: BEHAVIORS.includes(q.behavior as Behavior) ? (q.behavior as Behavior) : undefined,
    });
  }
  if (placements.length + creates.length < 1) return { plan: null, notes: [...notes, "Plan contained nothing usable."] };
  const lighting = r.lighting === "night" || r.lighting === "sunset" ? r.lighting : "day";
  const title = typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 64) : "Composed game";
  return { plan: { title, lighting, placements, creates }, notes };
}

// ------------------------------------------------------------ local planner
const COLORS: Record<string, string> = {
  red: "#c0392b", blue: "#2e6db0", green: "#2e8b57", yellow: "#f2c230", orange: "#e07a2f", purple: "#7a5aa8", pink: "#e88aa8",
  black: "#23272b", white: "#ecf0f1", grey: "#8a929a", gray: "#8a929a", brown: "#7a4a2a", gold: "#e8b93a", silver: "#aeb6bf", teal: "#2fa5a0",
};
const SIZE_WORDS: Record<string, number> = { tiny: 0.5, small: 0.7, little: 0.7, big: 1.5, large: 1.5, huge: 2, giant: 2.2, tall: 1.5, massive: 2.5 };
const COUNT_WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, few: 3, several: 4, couple: 2, many: 8, lots: 10, crowd: 10, army: 10, herd: 6, group: 4, dozen: 12 };
const ZONE_FOR: Record<StoreCategory, Zone> = {
  building: "scatter", vegetation: "scatter", vehicle: "scatter", character: "scatter", animal: "scatter", creature: "scatter", robot: "scatter",
  prop: "scatter", terrain: "scatter", collectible: "scatter", weapon: "scatter", gameplay: "edge",
};

const NOISE = new Set(["collect", "reach", "find", "get", "win", "play", "world", "level", "busy", "lively", "small", "many", "place", "area", "scene", "adventure", "story", "quest", "city", "street", "town", "village", "night", "day", "fantasy"]);

type Theme = { id: string; test: RegExp; build: (lib: StoreItem[], lagos: boolean) => Placement[] };
const find = (lib: StoreItem[], q: string, cat?: StoreCategory) => bestMatch(lib, q, cat)?.item.id;
const pl = (id: string | undefined, count: number, zone: Zone, edit?: Edit): Placement[] => (id ? [{ itemId: id, count, zone, ...(edit ? { edit } : {}) }] : []);

const THEMES: Theme[] = [
  { id: "city", test: /\b(city|street|town|market|lagos|road|downtown|urban|traffic|shop|taxi|bus|danfo|okada|keke)\b/, build: (lib, lagos) => [
    ...pl(find(lib, "straight road"), 4, "road"), ...pl(find(lib, "road crossing"), 1, "road"),
    ...pl(find(lib, "shop"), 3, "roadside"), ...pl(find(lib, "two-storey house"), 3, "roadside"), ...pl(find(lib, "apartment block"), 2, "roadside"),
    ...pl(find(lib, lagos ? "danfo bus" : "sedan"), 2, "onroad"), ...pl(find(lib, lagos ? "keke napep" : "taxi"), 2, "onroad"), ...(lagos ? pl(find(lib, "okada"), 2, "onroad") : pl(find(lib, "city bus"), 1, "onroad")),
    ...pl(find(lib, "street lamp"), 4, "roadside"), ...pl(find(lib, "bus stop"), 1, "roadside"), ...pl(find(lib, "market stall"), lagos ? 4 : 2, "roadside"),
    ...pl(find(lib, "bench"), 2, "roadside"), ...pl(find(lib, "oak tree"), 4, "scatter"), ...pl(find(lib, "trader"), 3, "scatter"), ...pl(find(lib, "villager"), 3, "scatter"),
  ] },
  { id: "village", test: /\b(village|farm|rural|countryside|hamlet|barn|medieval)\b/, build: (lib) => [
    ...pl(find(lib, "dirt path"), 3, "road"), ...pl(find(lib, "cottage"), 4, "roadside"), ...pl(find(lib, "round hut"), 3, "roadside"), ...pl(find(lib, "windmill"), 1, "center"),
    ...pl(find(lib, "oak tree"), 6, "scatter"), ...pl(find(lib, "stone well"), 1, "center"), ...pl(find(lib, "wooden fence"), 4, "edge"), ...pl(find(lib, "hay bale"), 3, "scatter"),
    ...pl(find(lib, "cow"), 2, "scatter"), ...pl(find(lib, "chicken"), 3, "scatter"), ...pl(find(lib, "farmer"), 2, "scatter"), ...pl(find(lib, "villager"), 3, "scatter"), ...pl(find(lib, "scarecrow"), 1, "scatter"),
  ] },
  { id: "fantasy", test: /\b(fantasy|castle|wizard|dragon|magic|kingdom|dungeon|knight|quest|medieval)\b/, build: (lib) => [
    ...pl(find(lib, "castle keep"), 1, "center"), ...pl(find(lib, "temple"), 1, "scatter"), ...pl(find(lib, "fantasy tree"), 6, "scatter"), ...pl(find(lib, "crystal cluster"), 3, "scatter"),
    ...pl(find(lib, "knight"), 2, "scatter"), ...pl(find(lib, "wizard"), 2, "scatter"), ...pl(find(lib, "slime"), 3, "scatter"), ...pl(find(lib, "golem"), 1, "scatter"), ...pl(find(lib, "red dragon"), 1, "edge"),
    ...pl(find(lib, "wooden torch post"), 4, "ring"), ...pl(find(lib, "ruby gem"), 5, "scatter"), ...pl(find(lib, "treasure chest"), 2, "scatter"), ...pl(find(lib, "blue exit portal"), 1, "edge"),
  ] },
  { id: "forest", test: /\b(forest|jungle|woods|woodland|camp|hiking|wilderness)\b/, build: (lib) => [
    ...pl(find(lib, "pine tree"), 10, "scatter"), ...pl(find(lib, "oak tree"), 6, "scatter"), ...pl(find(lib, "birch tree"), 4, "scatter"), ...pl(find(lib, "bush"), 6, "scatter"), ...pl(find(lib, "rock"), 5, "scatter"),
    ...pl(find(lib, "tent"), 1, "center"), ...pl(find(lib, "campfire"), 1, "center"), ...pl(find(lib, "deer"), 3, "scatter"), ...pl(find(lib, "grey wolf"), 2, "scatter"), ...pl(find(lib, "pond"), 1, "scatter"),
    ...pl(find(lib, "emerald gem"), 6, "scatter"), ...pl(find(lib, "goal flag"), 1, "edge"),
  ] },
  { id: "desert", test: /\b(desert|sand|oasis|dune|dunes|pyramid|arid)\b/, build: (lib) => [
    ...pl(find(lib, "sandy dune"), 4, "scatter"), ...pl(find(lib, "cactus"), 6, "scatter"), ...pl(find(lib, "palm tree"), 3, "ring"), ...pl(find(lib, "rock"), 4, "scatter"), ...pl(find(lib, "canvas tent"), 2, "center"),
    ...pl(find(lib, "horse"), 2, "scatter"), ...pl(find(lib, "trader"), 2, "scatter"), ...pl(find(lib, "black spider"), 2, "scatter"), ...pl(find(lib, "gold coin"), 8, "scatter"), ...pl(find(lib, "goal flag"), 1, "edge"),
  ] },
  { id: "scifi", test: /\b(sci-fi|scifi|space|robot|robots|futuristic|cyber|android|alien|mech)\b/, build: (lib) => [
    ...pl(find(lib, "skyscraper"), 2, "scatter"), ...pl(find(lib, "warehouse"), 2, "scatter"), ...pl(find(lib, "shipping container"), 4, "scatter"), ...pl(find(lib, "box bot"), 3, "scatter"), ...pl(find(lib, "wheel bot"), 2, "scatter"),
    ...pl(find(lib, "drone"), 3, "scatter"), ...pl(find(lib, "mech walker"), 1, "scatter"), ...pl(find(lib, "crystal cluster"), 3, "scatter"), ...pl(find(lib, "magic orb"), 6, "scatter"), ...pl(find(lib, "green exit portal"), 1, "edge"),
  ] },
];

const DEFAULT_THEME = (lib: StoreItem[]): Placement[] => [
  ...pl(find(lib, "grassy hill"), 2, "edge"), ...pl(find(lib, "oak tree"), 6, "scatter"), ...pl(find(lib, "bush"), 4, "scatter"), ...pl(find(lib, "rock"), 3, "scatter"),
  ...pl(find(lib, "cottage"), 2, "scatter"), ...pl(find(lib, "villager"), 3, "scatter"), ...pl(find(lib, "gold coin"), 8, "scatter"), ...pl(find(lib, "goal flag"), 1, "edge"),
];

export function planLocally(description: string, library: StoreItem[]): { plan: ComposePlan; notes: string[] } {
  const text = description.toLowerCase();
  const notes: string[] = [];
  const lagos = /\blagos|danfo|okada|keke|naija|nigeria/.test(text);
  const lighting: Lighting = /\b(night|midnight|dark|moonlit)\b/.test(text) ? "night" : /\b(sunset|dusk|evening|sunrise|dawn)\b/.test(text) ? "sunset" : "day";
  const themes = THEMES.filter((t) => t.test.test(text));
  const placements: Placement[] = [];
  for (const t of themes.slice(0, 2)) placements.push(...t.build(library, lagos));
  if (!themes.length) placements.push(...DEFAULT_THEME(library));

  // Extra things the creator named ("3 red dragons", "a giant robot").
  const words = text.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
  const nameWords = (id: string) => tokenize(library.find((i) => i.id === id)?.name ?? "");
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (COLORS[w] || SIZE_WORDS[w] || COUNT_WORDS[w] || NOISE.has(w) || /^\d+$/.test(w)) continue;
    const m = bestMatch(library, w);
    if (!m || m.score < 4) continue;
    const edit: Edit = {};
    let count: number | null = null;
    for (let back = 1; back <= 3 && i - back >= 0; back++) {
      const b = words[i - back];
      if (COLORS[b] && !edit.tint) edit.tint = COLORS[b];
      else if (SIZE_WORDS[b] && !edit.scale) edit.scale = SIZE_WORDS[b];
      else if (/^\d+$/.test(b)) { count = clamp(Number(b), 1, 30); break; }
      else if (COUNT_WORDS[b]) { count = COUNT_WORDS[b]; break; }
      else break;
    }
    const stemmed = tokenize(w)[0];
    const existing = placements.find((p) => nameWords(p.itemId).includes(stemmed));
    if (existing) {
      // The theme already brought this in: apply what the creator asked for to it.
      if (count !== null) existing.count = count;
      const own = library.find((it) => it.id === existing.itemId)?.name.toLowerCase() ?? "";
      if (edit.tint && !own.includes(words[i - 1] ?? "~")) existing.edit = { ...existing.edit, tint: edit.tint };
      if (edit.scale) existing.edit = { ...existing.edit, scale: edit.scale };
      continue;
    }
    if (edit.tint && m.item.name.toLowerCase().includes(words[i - 1] ?? "~")) delete edit.tint;
    placements.push({ itemId: m.item.id, count: count ?? 1, zone: ZONE_FOR[m.item.category], ...(Object.keys(edit).length ? { edit } : {}) });
  }
  if (!placements.length) notes.push("Nothing in the store matched. Try naming things, like 'a market with traders and a red car'.");
  const goal = library.find((i) => i.id.includes("goal-flag"));
  if (goal && !placements.some((p) => library.find((i) => i.id === p.itemId)?.behavior === "goal") && /\b(win|goal|finish|collect|race|reach)\b/.test(text)) placements.push({ itemId: goal.id, count: 1, zone: "edge" });
  const title = description.trim().replace(/^(make|create|build|design)\s+(me\s+)?(a|an|the)?\s*/i, "").split(/[.!?\n]/)[0].slice(0, 56) || "Composed game";
  return { plan: { title: title.charAt(0).toUpperCase() + title.slice(1), lighting, placements, creates: [] }, notes };
}

// ------------------------------------------------------------- scene builder
function rng(seedText: string) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SHAPE_KIND = { box: "cube", sphere: "sphere", cylinder: "cylinder", cone: "cone", torus: "torus", plane: "plane" } as const;
const WORLD_LIMIT = 17;
const ROAD_HALF = 1.8;

export type ComposeResult = {
  title: string; objects: SceneObject[]; plan: WorldPlan;
  used: { item: StoreItem; count: number; edited: boolean }[]; created: StoreItem[]; notes: string[];
};

export function buildScene(plan: ComposePlan, library: StoreItem[], seed = plan.title): ComposeResult {
  const random = rng(seed);
  const byId = new Map(library.map((i) => [i.id, i]));
  const existing = new Set(library.map((i) => i.id));
  const notes: string[] = [];
  const created: StoreItem[] = [];
  type Job = { item: StoreItem; count: number; zone: Zone; edited: boolean };
  const jobs: Job[] = [];
  for (const p of plan.placements) {
    const base = byId.get(p.itemId);
    if (!base) continue;
    jobs.push({ item: p.edit ? deriveItem(base, p.edit) : base, count: p.count, zone: p.zone, edited: Boolean(p.edit) });
  }
  for (const c of plan.creates) {
    const item = itemFromSpec(c, existing);
    created.push(item);
    jobs.push({ item: c.behavior ? { ...item, behavior: c.behavior } : item, count: c.count, zone: c.zone, edited: false });
  }

  const taken: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) => Math.abs(x) <= WORLD_LIMIT && Math.abs(z) <= WORLD_LIMIT && taken.every((t) => Math.hypot(t.x - x, t.z - z) >= t.r + r + 0.25);
  const objects: SceneObject[] = [];
  const used: ComposeResult["used"] = [];
  let groupN = 0;
  const hasRoad = jobs.some((j) => j.zone === "road");

  const emit = (item: StoreItem, x: number, z: number, yaw: number) => {
    const n = ++groupN, group = slug(item.name) + "-" + n, rot = eulerXYZ([0, yaw, 0]);
    item.parts.forEach((p, i) => {
      const w = apply3(rot, p.position);
      objects.push({
        id: group + "-" + (i + 1), name: item.parts.length === 1 ? item.name : item.name + " " + n + " (" + (i + 1) + ")", kind: SHAPE_KIND[p.shape],
        position: [round2(x + w[0]), round2(w[1]), round2(z + w[2])], rotation: composeEuler([0, yaw, 0], p.rotation).map(round2) as Vec3,
        scale: [...p.scale], color: p.color, group, ...(item.behavior ? { behavior: item.behavior } : {}),
      });
    });
    taken.push({ x, z, r: item.footprint });
  };

  // Roads first so everything else can respect them.
  let roadX = -WORLD_LIMIT;
  for (const j of jobs.filter((j) => j.zone === "road")) {
    const len = Math.max(2, j.item.size.w);
    let placed = 0;
    for (let k = 0; k < j.count && objects.length + j.item.parts.length <= MAX_SCENE_PARTS; k++) {
      const x = roadX + len / 2;
      if (x - len / 2 > WORLD_LIMIT) break;
      emit(j.item, x, 0, 0);
      taken.pop(); // roads are ground, not obstacles
      roadX += len;
      placed++;
    }
    if (placed) used.push({ item: j.item, count: placed, edited: j.edited });
  }

  const cap = (item: StoreItem) => objects.length + item.parts.length <= MAX_SCENE_PARTS;
  const place = (item: StoreItem, tries: (i: number) => [number, number, number] | null) => {
    for (let i = 0; i < 80; i++) {
      const c = tries(i);
      if (!c) return false;
      if (hasRoad && Math.abs(c[1]) < ROAD_HALF + item.footprint * 0.6 && item.category !== "terrain" && item.category !== "vehicle") continue;
      if (free(c[0], c[1], item.footprint)) { emit(item, c[0], c[1], c[2]); return true; }
    }
    return false;
  };

  let side = 1;
  let roadsideX = -WORLD_LIMIT + 3;
  const rest = [...jobs.filter((j) => j.zone === "onroad"), ...jobs.filter((j) => j.zone !== "road" && j.zone !== "onroad")];
  for (const j of rest) {
    let placed = 0;
    for (let k = 0; k < j.count; k++) {
      if (!cap(j.item)) { notes.push("Scene size limit reached; some items were left out."); break; }
      const item = j.item;
      let ok = false;
      switch (j.zone) {
        case "roadside": {
          side = -side;
          ok = place(item, (i) => {
            const x = roadsideX + i * 0.6 > WORLD_LIMIT ? -WORLD_LIMIT + 3 + random() * 2 * (WORLD_LIMIT - 3) : roadsideX + i * 0.6;
            return [x, side * (ROAD_HALF + 0.8 + item.size.d / 2), side > 0 ? Math.PI : 0];
          });
          if (!ok) ok = place(item, () => [(random() * 2 - 1) * WORLD_LIMIT, (random() < 0.5 ? -1 : 1) * (ROAD_HALF + 1 + random() * 10), 0]);
          roadsideX += item.size.w + 1.2;
          if (roadsideX > WORLD_LIMIT) roadsideX = -WORLD_LIMIT + 3;
          break;
        }
        case "onroad": ok = place(item, () => [(random() * 2 - 1) * (WORLD_LIMIT - 3), (random() < 0.5 ? -1 : 1) * 0.9, random() < 0.5 ? Math.PI / 2 : -Math.PI / 2]); break;
        case "center": ok = place(item, (i) => { const a = random() * Math.PI * 2, r = 2 + i * 0.12; return [Math.cos(a) * r, (hasRoad ? -1 : 1) * (4 + Math.sin(a) * r), random() * 6.28]; }); break;
        case "edge": ok = place(item, () => { const a = random() * Math.PI * 2, r = WORLD_LIMIT - item.footprint - 0.5; return [Math.cos(a) * r, Math.sin(a) * r, a + Math.PI]; }); break;
        case "ring": ok = place(item, (i) => { const a = (k / Math.max(1, j.count)) * Math.PI * 2 + i * 0.05, r = 7 + (i % 3) * 0.3; return [Math.cos(a) * r, Math.sin(a) * r, a]; }); break;
        default: ok = place(item, () => [(random() * 2 - 1) * (WORLD_LIMIT - 1), (random() * 2 - 1) * (WORLD_LIMIT - 1), random() * Math.PI * 2]);
      }
      if (ok) placed++;
    }
    if (placed) used.push({ item: j.item, count: placed, edited: j.edited });
    else if (j.count > 0) notes.push("No room left for " + j.item.name + ".");
  }

  // Spawn: nearest free spot to the middle of the south side.
  let spawn: Vec3 = [0, 0.6, hasRoad ? 4 : 6];
  for (let r = 0; r < 14; r += 1) {
    const found = [[0, 6 + r], [r, 6], [-r, 6], [0, 2 + r]].find(([x, z]) => free(x, z, 1.2));
    if (found) { spawn = [found[0], 0.6, found[1]]; break; }
  }
  const world: WorldPlan = {
    version: 1, name: plan.title, biome: "city", description: "Composed from the Nexus Store: " + used.map((u) => u.item.name).slice(0, 8).join(", "),
    objects, spawnPoint: spawn, lighting: plan.lighting, generatedAt: new Date().toISOString(),
  };
  return { title: plan.title, objects, plan: world, used, created, notes };
}

// Place one store item at the origin of an existing scene ("Add to scene").
export function placeSingle(item: StoreItem, at: Vec3 = [0, 0, 0]): SceneObject[] {
  const group = slug(item.name) + "-" + Date.now().toString(36);
  return item.parts.map((p, i) => ({
    id: group + "-" + (i + 1), name: item.parts.length === 1 ? item.name : item.name + " (" + (i + 1) + ")", kind: SHAPE_KIND[p.shape],
    position: [round2(at[0] + p.position[0]), round2(at[1] + p.position[1]), round2(at[2] + p.position[2])] as Vec3, rotation: [...p.rotation] as Vec3,
    scale: [...p.scale] as Vec3, color: p.color, group, ...(item.behavior ? { behavior: item.behavior } : {}),
  }));
}

export { searchStore };
