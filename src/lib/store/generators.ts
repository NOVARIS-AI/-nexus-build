// Starter library. Every item is built by code from a small set of parameters,
// so the catalogue is deterministic, free to host and instantly available.
// These are low-poly shape assemblies: real, playable game pieces, not
// production art. Imported models (glTF) will sit beside them in the store.

import type { Behavior } from "../engine/sceneDocument.ts";
import { ball, box, cone, cyl, disc, measure, normalizeColor, ring, round2, scaleParts, slug, tilt, wheel } from "./shapes.ts";
import type { StoreCategory, StoreItem, StorePart } from "./types.ts";

type Draft = { name: string; category: StoreCategory; tags: string[]; description: string; parts: StorePart[]; behavior?: Behavior };

const GLASS = "#4a6f8a", DOOR = "#5a3b28", DARK = "#22262b", WOOD = "#8a5a35", STONE = "#8d8f93", GOLD = "#e8b93a", STEEL = "#aeb6bf";

function finish(d: Draft, seen: Set<string>): StoreItem {
  let id = "starter-" + d.category + "-" + slug(d.name), n = 2;
  while (seen.has(id)) id = "starter-" + d.category + "-" + slug(d.name) + "-" + n++;
  seen.add(id);
  const parts = d.parts.map((p) => ({
    ...p,
    color: normalizeColor(p.color),
    position: p.position.map(round2) as StorePart["position"],
    scale: p.scale.map(round2) as StorePart["scale"],
    rotation: p.rotation.map(round2) as StorePart["rotation"],
  }));
  const { size, footprint } = measure(parts);
  return {
    id, name: d.name, category: d.category, tags: [...new Set([d.category, ...d.tags.map((t) => t.toLowerCase())])],
    description: d.description, parts, ...(d.behavior ? { behavior: d.behavior } : {}),
    source: "starter", license: "Nexus starter library (free to use in your games)",
    size: { w: round2(size.w), h: round2(size.h), d: round2(size.d) }, footprint: round2(footprint),
  };
}

// ---------------------------------------------------------------- buildings
const PALETTES: { name: string; wall: string; roof: string; trim: string }[] = [
  { name: "Terracotta", wall: "#c8795a", roof: "#7a3b2e", trim: "#f1e4c3" },
  { name: "Sandstone", wall: "#d8c08e", roof: "#8a6a45", trim: "#f6efe0" },
  { name: "Seafoam", wall: "#8ec5b4", roof: "#3f6f66", trim: "#f2f7f5" },
  { name: "Slate Blue", wall: "#6b87a8", roof: "#2f3f58", trim: "#e8eef5" },
  { name: "Mustard", wall: "#d9a93a", roof: "#6b4a2a", trim: "#fff4d6" },
  { name: "Whitewash", wall: "#ece7dc", roof: "#b4533c", trim: "#8a8f96" },
];

function gable(w: number, d: number, h: number, color: string, rise = 0.55): StorePart[] {
  const run = w / 2, rh = run * rise, ang = Math.atan(rise), len = run / Math.cos(ang) + 0.25;
  return [
    box(len, 0.16, d + 0.5, -run / 2, h + rh / 2 - 0.02, 0, color, { rot: [0, 0, ang] }),
    box(len, 0.16, d + 0.5, run / 2, h + rh / 2 - 0.02, 0, color, { rot: [0, 0, -ang] }),
  ];
}
const windows = (xs: number[], y: number, z: number, w = 0.7, h = 0.8) => xs.map((x) => box(w, h, 0.08, x, y, z, GLASS));

function house(style: string, p: (typeof PALETTES)[number]): Draft {
  const tags = ["house", "home", "building", p.name.toLowerCase(), style.toLowerCase()];
  const name = p.name + " " + style;
  let parts: StorePart[];
  let description = "A " + style.toLowerCase() + " in " + p.name.toLowerCase() + " tones.";
  switch (style) {
    case "Bungalow": {
      const w = 4.4, d = 3.4, h = 2.3;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), ...gable(w, d, h, p.roof), box(0.95, 1.7, 0.1, 0, 0, d / 2 + 0.02, DOOR), ...windows([-1.5, 1.5], 0.9, d / 2 + 0.02), box(0.5, 0.6, 0.5, 1.3, h + 0.5, -0.6, STONE)];
      break;
    }
    case "Two-Storey House": {
      const w = 4.2, d = 3.6, h = 4.4;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), box(w + 0.3, 0.25, d + 0.3, 0, h, 0, p.roof), box(0.95, 1.7, 0.1, 0, 0, d / 2 + 0.02, DOOR), ...windows([-1.3, 1.3], 0.9, d / 2 + 0.02), ...windows([-1.3, 0, 1.3], 2.8, d / 2 + 0.02), box(w + 0.2, 0.12, 0.2, 0, 2.3, d / 2 + 0.1, p.trim)];
      break;
    }
    case "Shop": {
      const w = 4.8, d = 3.4, h = 2.8;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), box(w + 0.2, 0.2, d + 0.2, 0, h, 0, p.roof), box(2.6, 1.3, 0.08, -0.6, 0.55, d / 2 + 0.02, GLASS), box(0.9, 1.9, 0.1, 1.55, 0, d / 2 + 0.02, DOOR), box(w, 0.12, 1.1, 0, 2.2, d / 2 + 0.5, p.trim, { rot: [0.3, 0, 0] }), box(3, 0.45, 0.1, 0, h - 0.1, d / 2 + 0.05, p.roof)];
      description = "A street-front shop with an awning and a big display window.";
      tags.push("shop", "store", "market");
      break;
    }
    case "Round Hut": {
      parts = [cyl(1.7, 2.1, 0, 0, 0, p.wall, { tint: true }), cone(2.3, 1.7, 0, 2.1, 0, p.roof), box(0.8, 1.5, 0.1, 0, 0, 1.68, DOOR)];
      description = "A round hut with a thatched cone roof.";
      tags.push("hut", "village", "rural");
      break;
    }
    case "Watch Tower": {
      parts = [cyl(1.25, 6, 0, 0, 0, p.wall, { tint: true }), cyl(1.6, 0.35, 0, 6, 0, p.trim), cone(1.8, 1.8, 0, 6.35, 0, p.roof), box(0.7, 1.3, 0.1, 0, 0, 1.22, DOOR), ...windows([0], 4.2, 1.22, 0.45, 0.7)];
      description = "A tall stone watch tower.";
      tags.push("tower", "defense", "landmark");
      break;
    }
    case "Warehouse": {
      const w = 7.5, d = 4.6, h = 3.4;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), ...gable(w, d, h, p.roof, 0.18), box(3, 2.7, 0.1, 0, 0, d / 2 + 0.02, STEEL), ...windows([-3, 3], 2, d / 2 + 0.02, 1, 0.5)];
      tags.push("warehouse", "industrial", "storage");
      break;
    }
    case "Apartment Block": {
      const w = 5.2, d = 3.6, h = 8.2;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), box(w + 0.2, 0.3, d + 0.2, 0, h, 0, p.roof), box(1, 1.8, 0.1, 0, 0, d / 2 + 0.02, DOOR)];
      for (const y of [2.5, 4.5, 6.5]) parts.push(...windows([-1.7, 0, 1.7], y, d / 2 + 0.02));
      tags.push("apartment", "flats", "city", "tall");
      break;
    }
    case "Villa": {
      const w = 6, d = 4;
      parts = [box(w, 2.6, d, 0, 0, 0, p.wall, { tint: true }), box(3, 2.6, 2.6, w / 2 - 1.5, 0, d / 2 + 1.3 - 0.2, p.wall, { tint: true }), box(w + 0.4, 0.22, d + 0.4, 0, 2.6, 0, p.roof), box(3.2, 0.22, 2.8, w / 2 - 1.5, 2.6, d / 2 + 1.1, p.roof), box(0.95, 1.8, 0.1, -1, 0, d / 2 + 0.02, DOOR), ...windows([-2.3, 0.6], 0.9, d / 2 + 0.02), cyl(0.18, 2.6, -2.8, 0, d / 2 + 0.2, p.trim)];
      tags.push("villa", "rich", "luxury");
      break;
    }
    default: { // Cottage with porch
      const w = 4, d = 3.2, h = 2.2;
      parts = [box(w, h, d, 0, 0, 0, p.wall, { tint: true }), ...gable(w, d, h, p.roof, 0.7), box(0.9, 1.7, 0.1, 0.8, 0, d / 2 + 0.02, DOOR), ...windows([-1.2], 0.9, d / 2 + 0.02), box(2.4, 0.12, 1.1, 0.5, 2, d / 2 + 0.55, p.trim), cyl(0.09, 2, -0.6, 0, d / 2 + 1, p.trim), cyl(0.09, 2, 1.6, 0, d / 2 + 1, p.trim), box(0.45, 0.9, 0.45, -1.2, h + 0.5, -0.5, STONE)];
      tags.push("cottage", "porch", "village");
    }
  }
  return { name, category: "building", tags, description, parts };
}

function landmarks(): Draft[] {
  const out: Draft[] = [];
  for (const [nm, c] of [["Stone", "#9a9da3"], ["Sandstone", "#d2b887"]] as const) {
    out.push({ name: nm + " Castle Keep", category: "building", tags: ["castle", "fortress", "fantasy", "landmark", "medieval"], description: "A walled keep with four corner towers.",
      parts: [box(7, 3.6, 7, 0, 0, 0, c, { tint: true }), ...[[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]].flatMap(([x, z]) => [cyl(1, 5.2, x, 0, z, c, { tint: true }), cone(1.3, 1.6, x, 5.2, z, "#8b2f2f")]), box(1.6, 2.4, 0.2, 0, 0, 3.55, DOOR)] });
    out.push({ name: nm + " Temple", category: "building", tags: ["temple", "ruins", "ancient", "landmark", "fantasy"], description: "An ancient columned temple.",
      parts: [box(7, 0.4, 5, 0, 0, 0, c, { tint: true }), ...[-2.7, -0.9, 0.9, 2.7].flatMap((x) => [cyl(0.35, 3, x, 0.4, 1.8, c), cyl(0.35, 3, x, 0.4, -1.8, c)]), box(7.4, 0.5, 5.4, 0, 3.4, 0, c, { tint: true }), box(5, 0.4, 0.6, 0, 3.9, 2.4, c, { rot: [0, 0, 0] })] });
  }
  out.push({ name: "Lighthouse", category: "building", tags: ["lighthouse", "coast", "landmark", "sea"], description: "A striped lighthouse with a glowing lamp.",
    parts: [cyl(1.5, 2, 0, 0, 0, "#f2f2f2", { tint: true }), cyl(1.25, 2, 0, 2, 0, "#c0392b"), cyl(1.0, 2, 0, 4, 0, "#f2f2f2"), cyl(0.85, 1.5, 0, 6, 0, "#c0392b"), cyl(0.7, 0.9, 0, 7.5, 0, "#ffe9a3"), cone(0.9, 0.9, 0, 8.4, 0, "#333a40")] });
  out.push({ name: "Windmill", category: "building", tags: ["windmill", "farm", "landmark", "rural"], description: "A farm windmill with four sails.",
    parts: [cyl(1.3, 4.2, 0, 0, 0, "#d9c9a3", { tint: true }), cone(1.6, 1.6, 0, 4.2, 0, "#7a4a2a"), box(0.25, 3.8, 0.1, 0, 4.4, 1.5, WOOD), box(3.8, 0.25, 0.1, 0, 4.4, 1.5, WOOD), box(0.9, 1.4, 0.1, 0, 0, 1.28, DOOR)] });
  out.push({ name: "Mosque", category: "building", tags: ["mosque", "landmark", "religion", "dome", "city"], description: "A domed mosque with a minaret.",
    parts: [box(6, 3.2, 6, 0, 0, 0, "#efe9da", { tint: true }), ball(2.4, 0, 3.2, 0, "#3f8f7a", { squash: [1, 0.8, 1] }), cyl(0.4, 7.5, 3.8, 0, -2.6, "#efe9da"), cone(0.55, 1, 3.8, 7.5, -2.6, "#3f8f7a"), box(1.2, 2, 0.1, 0, 0, 3.02, DOOR)] });
  out.push({ name: "Church", category: "building", tags: ["church", "landmark", "religion", "steeple", "city"], description: "A small church with a steeple.",
    parts: [box(4, 3, 7, 0, 0, 0, "#ece7dc", { tint: true }), ...gable(4, 7, 3, "#7a3b2e", 0.6), box(1.6, 5, 1.6, 0, 0, 3.4, "#ece7dc"), cone(1.3, 2.4, 0, 5, 3.4, "#7a3b2e"), box(1, 1.8, 0.1, 0, 0, 3.52, DOOR)] });
  out.push({ name: "Gas Station", category: "building", tags: ["gas", "petrol", "fuel", "station", "city", "shop"], description: "A petrol station with pumps and a canopy.",
    parts: [box(4, 2.6, 3, -3, 0, 0, "#e8e8e8", { tint: true }), box(6, 0.3, 4, 1.5, 3.6, 1, "#c0392b"), cyl(0.15, 3.6, -1, 0, 2.6, STEEL), cyl(0.15, 3.6, 4, 0, 2.6, STEEL), box(0.5, 1.3, 0.5, 0.6, 0, 1, "#2e86c1"), box(0.5, 1.3, 0.5, 2.4, 0, 1, "#2e86c1")] });
  out.push({ name: "Skyscraper", category: "building", tags: ["skyscraper", "tower", "city", "tall", "office"], description: "A glass office skyscraper.",
    parts: [box(5, 18, 5, 0, 0, 0, "#7fa3c4", { tint: true }), box(5.2, 0.4, 5.2, 0, 18, 0, "#3c4750"), cyl(0.12, 3, 0, 18.4, 0, STEEL), ...[3, 6, 9, 12, 15].map((y) => box(5.1, 0.25, 5.1, 0, y, 0, "#5e7f9c"))] });
  return out;
}

// --------------------------------------------------------------- vegetation
function tree(species: string, k: number, label: string): Draft {
  let parts: StorePart[], tags = ["tree", "plant", species.toLowerCase()], desc = "";
  switch (species) {
    case "Pine": parts = [cyl(0.25, 1.4, 0, 0, 0, "#6b4a2a"), cone(1.5, 2, 0, 1, 0, "#2f6b3c", { tint: true }), cone(1.15, 1.8, 0, 2.3, 0, "#347a44", { tint: true }), cone(0.8, 1.6, 0, 3.5, 0, "#3a8a4c", { tint: true })]; desc = "An evergreen pine."; tags.push("forest", "evergreen"); break;
    case "Oak": parts = [cyl(0.35, 2.2, 0, 0, 0, "#6b4a2a"), ball(1.5, 0, 3.3, 0, "#3f7f3a", { tint: true }), ball(1.0, 1.0, 2.9, 0.4, "#4a8f43", { tint: true }), ball(1.0, -1.0, 3.0, -0.3, "#44873e", { tint: true })]; desc = "A broad leafy oak."; tags.push("forest", "park"); break;
    case "Palm": parts = [cyl(0.22, 4.4, 0, 0, 0, "#9a7a4a"), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return tilt(box(2.2, 0.06, 0.5, Math.cos(a) * 1.0, 4.5, Math.sin(a) * 1.0, "#3f9a4a", { tint: true }), [0, -a, -0.35]); })]; desc = "A tropical palm tree."; tags.push("tropical", "beach", "lagos"); break;
    case "Birch": parts = [cyl(0.2, 3, 0, 0, 0, "#e8e4da"), ball(1.0, 0, 3.4, 0, "#7fb55a", { tint: true }), ball(0.7, 0.6, 2.7, 0.3, "#8cc263", { tint: true })]; desc = "A slender white birch."; tags.push("forest", "park"); break;
    case "Baobab": parts = [cyl(0.95, 3.4, 0, 0, 0, "#8b7355"), ball(1.6, 0, 4.0, 0, "#5f8f3a", { tint: true, squash: [1.3, 0.6, 1.3] }), ball(0.9, 1.4, 3.6, 0.6, "#6a9c42", { tint: true })]; desc = "A huge, thick-trunked baobab."; tags.push("savanna", "africa", "landmark"); break;
    case "Bush": parts = [ball(0.8, 0, 0.6, 0, "#4a8f43", { tint: true }), ball(0.6, 0.6, 0.5, 0.2, "#3f7f3a", { tint: true }), ball(0.55, -0.6, 0.45, -0.1, "#55a14c", { tint: true })]; desc = "A round shrub."; tags.push("shrub", "garden"); break;
    case "Cactus": parts = [cyl(0.4, 2.4, 0, 0, 0, "#4f9a5b", { tint: true }), cyl(0.22, 1.0, 0.7, 1.0, 0, "#4f9a5b", { tint: true }), box(0.3, 0.3, 0.3, 0.45, 1.05, 0, "#4f9a5b", { tint: true }), cyl(0.22, 0.8, -0.65, 1.4, 0, "#4f9a5b", { tint: true }), box(0.3, 0.3, 0.3, -0.4, 1.45, 0, "#4f9a5b", { tint: true })]; desc = "A desert cactus."; tags.push("desert"); break;
    case "Hedge": parts = [box(3, 1.1, 0.9, 0, 0, 0, "#3f7f3a", { tint: true })]; desc = "A clipped garden hedge."; tags.push("garden", "fence"); break;
    case "Flower Bed": parts = [box(2.4, 0.3, 1.2, 0, 0, 0, "#6b4a2a"), ...[-0.9, -0.3, 0.3, 0.9].flatMap((x, i) => [ball(0.2, x, 0.5, -0.2, ["#e56f67", "#e8b93a", "#a58add", "#f0e8dc"][i], { tint: i === 0 }), ball(0.2, x + 0.1, 0.5, 0.3, ["#e8b93a", "#e56f67", "#f0e8dc", "#a58add"][i])])]; desc = "A bed of bright flowers."; tags.push("garden", "flowers"); break;
    default: parts = [box(0.7, 2.2, 0.7, 0, 0, 0, "#6b4a2a"), ball(1.0, 0, 2.6, 0, "#7a5aa8", { tint: true })]; desc = "A fantasy tree."; tags.push("fantasy");
  }
  return { name: [label, species === "Flower Bed" ? "Flower Bed" : species + (["Bush", "Cactus", "Hedge"].includes(species) ? "" : " Tree")].filter(Boolean).join(" "), category: "vegetation", tags, description: desc, parts: scaleParts(parts, k) };
}

// ------------------------------------------------------------------ vehicles
function vehicle(type: string, color: string, colorName: string): Draft {
  const tags = ["vehicle", "car", type.toLowerCase(), colorName.toLowerCase(), "drive"];
  let parts: StorePart[], desc = "";
  const lights = (z: number, y: number, w: number) => [box(0.3, 0.2, 0.08, -w / 2 + 0.25, y, z, "#fff1b0"), box(0.3, 0.2, 0.08, w / 2 - 0.25, y, z, "#fff1b0")];
  switch (type) {
    case "Sedan": parts = [box(1.8, 0.65, 4.2, 0, 0.3, 0, color, { tint: true }), box(1.55, 0.6, 2.2, 0, 0.95, -0.2, GLASS), box(1.5, 0.06, 2.1, 0, 1.55, -0.2, color, { tint: true }), wheel(0.38, 0.3, -0.95, 1.3), wheel(0.38, 0.3, 0.95, 1.3), wheel(0.38, 0.3, -0.95, -1.3), wheel(0.38, 0.3, 0.95, -1.3), ...lights(2.1, 0.7, 1.8)]; desc = "A family sedan."; break;
    case "Hatchback": parts = [box(1.7, 0.65, 3.4, 0, 0.3, 0, color, { tint: true }), box(1.5, 0.65, 2.2, 0, 0.95, -0.4, GLASS), box(1.45, 0.06, 2.1, 0, 1.6, -0.4, color, { tint: true }), wheel(0.36, 0.28, -0.9, 1.1), wheel(0.36, 0.28, 0.9, 1.1), wheel(0.36, 0.28, -0.9, -1.1), wheel(0.36, 0.28, 0.9, -1.1), ...lights(1.7, 0.7, 1.7)]; desc = "A compact hatchback."; break;
    case "Pickup": parts = [box(1.9, 0.7, 4.8, 0, 0.3, 0, color, { tint: true }), box(1.7, 0.7, 1.6, 0, 1.0, 0.9, GLASS), box(1.7, 0.06, 1.5, 0, 1.7, 0.9, color, { tint: true }), box(1.8, 0.35, 1.9, 0, 1.0, -1.4, color, { tint: true }), wheel(0.42, 0.34, -1.0, 1.5), wheel(0.42, 0.34, 1.0, 1.5), wheel(0.42, 0.34, -1.0, -1.5), wheel(0.42, 0.34, 1.0, -1.5)]; desc = "A pickup truck with an open bed."; tags.push("truck", "cargo"); break;
    case "Danfo Bus": parts = [box(2.1, 1.9, 4.8, 0, 0.45, 0, color, { tint: true }), box(2.12, 0.28, 4.82, 0, 1.2, 0, "#1b1b1b"), box(2.12, 0.55, 3.8, 0, 1.55, -0.3, GLASS), box(1.9, 0.08, 4.4, 0, 2.38, 0, color, { tint: true }), wheel(0.45, 0.32, -1.05, 1.6), wheel(0.45, 0.32, 1.05, 1.6), wheel(0.45, 0.32, -1.05, -1.6), wheel(0.45, 0.32, 1.05, -1.6), ...lights(2.4, 0.8, 2.1)]; desc = "A yellow-and-black danfo minibus, the classic Lagos city bus."; tags.push("danfo", "bus", "lagos", "minibus", "transport", "yellow"); break;
    case "City Bus": parts = [box(2.5, 2.7, 10, 0, 0.5, 0, color, { tint: true }), box(2.52, 0.9, 9.4, 0, 1.6, 0, GLASS), box(2.3, 0.1, 9.8, 0, 3.2, 0, color, { tint: true }), ...[-3.2, 3.2].flatMap((z) => [wheel(0.5, 0.4, -1.2, z), wheel(0.5, 0.4, 1.2, z)]), box(1.1, 1.9, 0.08, 0.8, 0.5, 5.02, "#2b2f33")]; desc = "A long city bus."; tags.push("bus", "transport", "public"); break;
    case "Truck": parts = [box(2.4, 2.4, 2.2, 0, 0.55, 3, color, { tint: true }), box(2.3, 0.9, 0.08, 0, 1.6, 4.12, GLASS), box(2.6, 2.8, 5.8, 0, 0.7, -1.2, "#e9ecef"), ...[3, -0.5, -2.3].flatMap((z) => [wheel(0.5, 0.4, -1.2, z), wheel(0.5, 0.4, 1.2, z)])]; desc = "A cargo truck."; tags.push("truck", "cargo", "delivery"); break;
    case "Taxi": parts = [box(1.8, 0.65, 4.2, 0, 0.3, 0, "#f2c230", { tint: true }), box(1.55, 0.6, 2.2, 0, 0.95, -0.2, GLASS), box(1.5, 0.06, 2.1, 0, 1.55, -0.2, "#f2c230", { tint: true }), box(0.7, 0.25, 0.3, 0, 1.6, -0.2, "#fff"), wheel(0.38, 0.3, -0.95, 1.3), wheel(0.38, 0.3, 0.95, 1.3), wheel(0.38, 0.3, -0.95, -1.3), wheel(0.38, 0.3, 0.95, -1.3)]; desc = "A yellow taxi cab."; tags.push("taxi", "cab", "city"); break;
    case "Sports Car": parts = [box(1.9, 0.5, 4.4, 0, 0.25, 0, color, { tint: true }), box(1.45, 0.45, 1.8, 0, 0.75, -0.2, GLASS), box(1.4, 0.05, 1.7, 0, 1.2, -0.2, color, { tint: true }), box(1.9, 0.08, 0.5, 0, 0.95, -2.1, color, { tint: true }), wheel(0.36, 0.34, -1.0, 1.4), wheel(0.36, 0.34, 1.0, 1.4), wheel(0.36, 0.34, -1.0, -1.4), wheel(0.36, 0.34, 1.0, -1.4)]; desc = "A low, fast sports car."; tags.push("sports", "racing", "fast"); break;
    case "Keke Napep": parts = [box(1.3, 0.8, 2.2, 0, 0.35, -0.2, color, { tint: true }), box(1.3, 0.1, 1.8, 0, 1.75, -0.4, "#1f6f3a"), cyl(0.04, 1, -0.6, 0.8, 0.5, DARK), cyl(0.04, 1, 0.6, 0.8, 0.5, DARK), cyl(0.04, 1, -0.6, 0.8, -0.9, DARK), cyl(0.04, 1, 0.6, 0.8, -0.9, DARK), wheel(0.3, 0.2, 0, 1.0), wheel(0.3, 0.22, -0.7, -0.9), wheel(0.3, 0.22, 0.7, -0.9)]; desc = "A three-wheeled keke tricycle taxi."; tags.push("keke", "napep", "tricycle", "lagos", "transport"); break;
    case "Okada": parts = [box(0.35, 0.4, 1.6, 0, 0.5, 0, color, { tint: true }), box(0.4, 0.15, 0.7, 0, 0.95, -0.2, "#222"), box(0.7, 0.07, 0.07, 0, 1.15, 0.55, STEEL), wheel(0.34, 0.14, 0, 0.8), wheel(0.34, 0.14, 0, -0.8)]; desc = "A motorbike taxi."; tags.push("okada", "motorbike", "motorcycle", "bike", "lagos", "transport"); break;
    default: parts = [box(2.2, 1.3, 4.2, 0, 0.3, 0, color, { tint: true }), box(2.0, 0.6, 1.4, 0, 1.55, 0.7, GLASS), box(2.2, 0.14, 2, 0, 1.6, -1, "#9aa3ad"), wheel(0.42, 0.34, -1.1, 1.4), wheel(0.42, 0.34, 1.1, 1.4), wheel(0.42, 0.34, -1.1, -1.4), wheel(0.42, 0.34, 1.1, -1.4)]; desc = "A delivery van."; tags.push("van", "delivery");
  }
  return { name: (type === "Danfo Bus" || type === "Taxi" || type === "Keke Napep" ? "" : colorName + " ") + type, category: "vehicle", tags, description: desc, parts };
}

// ---------------------------------------------------------------- characters
const SKINS: [string, string][] = [["Fair", "#f1c8a0"], ["Golden", "#e0ac74"], ["Tan", "#b57a4c"], ["Brown", "#8a5a3b"], ["Deep Brown", "#5c3a26"], ["Ebony", "#3b2418"]];
type Role = { name: string; shirt: string; pants: string; hat?: "cap" | "helmet" | "wizard" | "crown" | "chef" | "hard"; held?: "sword" | "staff" | "tool" | "bag"; tags: string[] };
const ROLES: Role[] = [
  { name: "Villager", shirt: "#7a9e6b", pants: "#6b5a43", tags: ["villager", "civilian", "npc"] },
  { name: "Trader", shirt: "#c9843a", pants: "#4a3b2c", held: "bag", tags: ["trader", "merchant", "market", "shop", "npc"] },
  { name: "Farmer", shirt: "#b5543c", pants: "#3f5878", hat: "cap", tags: ["farmer", "rural", "npc"] },
  { name: "Guard", shirt: "#4a5d7a", pants: "#2f3a4d", hat: "helmet", held: "sword", tags: ["guard", "police", "soldier", "npc"] },
  { name: "Knight", shirt: "#9ba3ad", pants: "#6b737d", hat: "helmet", held: "sword", tags: ["knight", "warrior", "fantasy", "npc"] },
  { name: "Wizard", shirt: "#5b3f9a", pants: "#3b2a66", hat: "wizard", held: "staff", tags: ["wizard", "mage", "magic", "fantasy", "npc"] },
  { name: "Soldier", shirt: "#59693f", pants: "#464f33", hat: "helmet", tags: ["soldier", "army", "military", "npc"] },
  { name: "Doctor", shirt: "#eceff1", pants: "#48739a", tags: ["doctor", "medic", "hospital", "npc"] },
  { name: "Student", shirt: "#d35f5f", pants: "#2e3b52", held: "bag", tags: ["student", "school", "npc"] },
  { name: "Chef", shirt: "#f4f4f4", pants: "#3a3a3a", hat: "chef", tags: ["chef", "cook", "restaurant", "food", "npc"] },
  { name: "Builder", shirt: "#e0883a", pants: "#3f5878", hat: "hard", held: "tool", tags: ["builder", "worker", "construction", "npc"] },
  { name: "Hero", shirt: "#2e86c1", pants: "#273746", held: "sword", tags: ["hero", "player", "adventurer"] },
];
function person(role: Role, skinName: string, skin: string): Draft {
  const parts: StorePart[] = [
    box(0.3, 0.85, 0.3, -0.18, 0, 0, role.pants), box(0.3, 0.85, 0.3, 0.18, 0, 0, role.pants),
    box(0.7, 0.8, 0.4, 0, 0.85, 0, role.shirt, { tint: true }),
    box(0.22, 0.75, 0.25, -0.46, 0.88, 0, role.shirt, { tint: true }), box(0.22, 0.75, 0.25, 0.46, 0.88, 0, role.shirt, { tint: true }),
    ball(0.28, 0, 1.95, 0, skin), ball(0.04, -0.1, 1.98, 0.25, "#1b1b1b"), ball(0.04, 0.1, 1.98, 0.25, "#1b1b1b"),
  ];
  if (role.hat === "cap") parts.push(cyl(0.3, 0.12, 0, 2.12, 0, "#7a5a2a"), box(0.34, 0.05, 0.25, 0, 2.15, 0.28, "#7a5a2a"));
  if (role.hat === "helmet") parts.push(ball(0.31, 0, 2.05, 0, "#8d949b", { squash: [1, 0.8, 1] }));
  if (role.hat === "wizard") parts.push(cyl(0.42, 0.05, 0, 2.13, 0, "#3b2a66"), cone(0.3, 0.8, 0, 2.17, 0, "#5b3f9a"));
  if (role.hat === "crown") parts.push(cyl(0.28, 0.2, 0, 2.15, 0, GOLD));
  if (role.hat === "chef") parts.push(cyl(0.26, 0.4, 0, 2.15, 0, "#fafafa"));
  if (role.hat === "hard") parts.push(ball(0.3, 0, 2.08, 0, "#f2c230", { squash: [1, 0.7, 1] }));
  if (!role.hat) parts.push(ball(0.29, 0, 2.03, -0.03, "#2b1d14", { squash: [1, 0.65, 1] }));
  if (role.held === "sword") parts.push(box(0.07, 1.0, 0.04, 0.62, 0.7, 0.2, STEEL), box(0.22, 0.05, 0.06, 0.62, 0.7, 0.2, GOLD));
  if (role.held === "staff") parts.push(cyl(0.04, 2.1, 0.62, 0, 0.25, WOOD), ball(0.1, 0.62, 2.25, 0.25, "#7fd1ff"));
  if (role.held === "tool") parts.push(box(0.06, 0.8, 0.06, 0.62, 0.6, 0.25, WOOD), box(0.3, 0.14, 0.1, 0.62, 1.38, 0.25, STEEL));
  if (role.held === "bag") parts.push(box(0.3, 0.35, 0.18, -0.55, 0.65, 0.05, "#7a5a2a"));
  return { name: role.name + " (" + skinName + ")", category: "character", tags: [...role.tags, "person", "human", "character", skinName.toLowerCase()], description: "A " + role.name.toLowerCase() + " character with " + skinName.toLowerCase() + " skin.", parts, behavior: role.name === "Hero" ? undefined : "wander" };
}

// ------------------------------------------------------------------- animals
type Animal = { name: string; body: string; len: number; h: number; w: number; leg: number; head: number; tags: string[]; extra?: (c: string) => StorePart[] };
const ANIMALS: Animal[] = [
  { name: "Dog", body: "#a8743c", len: 1.0, h: 0.5, w: 0.4, leg: 0.45, head: 0.28, tags: ["dog", "pet"], extra: (c) => [box(0.12, 0.3, 0.12, 0, 0.85, -0.55, c, { rot: [0.6, 0, 0] }), box(0.1, 0.25, 0.14, -0.16, 1.2, 0.55, "#3b2a1a"), box(0.1, 0.25, 0.14, 0.16, 1.2, 0.55, "#3b2a1a")] },
  { name: "Cat", body: "#8f8f95", len: 0.7, h: 0.35, w: 0.3, leg: 0.3, head: 0.2, tags: ["cat", "pet"], extra: (c) => [box(0.08, 0.5, 0.08, 0, 0.6, -0.45, c, { rot: [0.5, 0, 0] }), cone(0.07, 0.15, -0.1, 0.85, 0.4, c), cone(0.07, 0.15, 0.1, 0.85, 0.4, c)] },
  { name: "Cow", body: "#f2f2f2", len: 1.9, h: 0.95, w: 0.8, leg: 0.8, head: 0.38, tags: ["cow", "cattle", "farm"], extra: () => [box(0.5, 0.05, 0.5, 0.2, 1.78, 0.2, "#2b2b2b"), cone(0.06, 0.25, -0.2, 1.65, 0.95, "#e8e0c8"), cone(0.06, 0.25, 0.2, 1.65, 0.95, "#e8e0c8")] },
  { name: "Goat", body: "#e9e2d0", len: 1.1, h: 0.6, w: 0.45, leg: 0.55, head: 0.25, tags: ["goat", "farm"], extra: () => [cone(0.05, 0.3, -0.1, 1.1, 0.6, "#6b5a43"), cone(0.05, 0.3, 0.1, 1.1, 0.6, "#6b5a43")] },
  { name: "Horse", body: "#7a4a2a", len: 2.0, h: 0.9, w: 0.65, leg: 1.1, head: 0.35, tags: ["horse", "ride", "farm"], extra: () => [box(0.14, 0.6, 0.4, 0, 1.95, 0.7, "#2b1d14"), box(0.1, 0.6, 0.1, 0, 1.4, -1.05, "#2b1d14", { rot: [0.5, 0, 0] })] },
  { name: "Sheep", body: "#f4f1ea", len: 1.0, h: 0.7, w: 0.7, leg: 0.4, head: 0.22, tags: ["sheep", "farm", "wool"] },
  { name: "Pig", body: "#f0a9b0", len: 1.2, h: 0.6, w: 0.6, leg: 0.3, head: 0.28, tags: ["pig", "farm"] },
  { name: "Deer", body: "#a9794a", len: 1.4, h: 0.65, w: 0.45, leg: 0.95, head: 0.26, tags: ["deer", "forest", "wild"], extra: () => [cyl(0.03, 0.6, -0.1, 1.75, 0.8, "#6b5a43", { rot: [0.3, 0, 0.3] }), cyl(0.03, 0.6, 0.1, 1.75, 0.8, "#6b5a43", { rot: [0.3, 0, -0.3] })] },
  { name: "Wolf", body: "#707880", len: 1.3, h: 0.55, w: 0.45, leg: 0.6, head: 0.3, tags: ["wolf", "wild", "predator"], extra: (c) => [box(0.12, 0.5, 0.12, 0, 0.9, -0.7, c, { rot: [0.7, 0, 0] })] },
];
function quadruped(a: Animal, color: string, colorName: string, label: string): Draft {
  const bodyY = a.leg, parts: StorePart[] = [box(a.w, a.h, a.len, 0, bodyY, 0, color, { tint: true })];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.14, a.leg, 0.14, sx * (a.w / 2 - 0.1), 0, sz * (a.len / 2 - 0.15), color, { tint: true }));
  parts.push(box(a.head * 1.6, a.head * 1.6, a.head * 1.8, 0, bodyY + a.h - a.head * 0.5, a.len / 2 + a.head * 0.5, color, { tint: true }), box(a.head * 0.9, a.head * 0.7, a.head * 0.7, 0, bodyY + a.h - a.head * 0.9, a.len / 2 + a.head * 1.4, "#2b2b2b"), ball(0.04, -a.head * 0.5, bodyY + a.h - a.head * 0.05, a.len / 2 + a.head * 1.3, "#111"), ball(0.04, a.head * 0.5, bodyY + a.h - a.head * 0.05, a.len / 2 + a.head * 1.3, "#111"));
  if (a.extra) parts.push(...a.extra(color));
  return { name: label, category: "animal", tags: [...a.tags, "animal", colorName.toLowerCase(), "creature"], description: "A " + label.toLowerCase() + ".", parts, behavior: "wander" };
}
function chicken(color: string, name: string): Draft {
  return { name: name + " Chicken", category: "animal", tags: ["chicken", "hen", "bird", "farm", "animal", name.toLowerCase()], description: "A farmyard chicken.", behavior: "wander", parts: [ball(0.3, 0, 0.55, 0, color, { tint: true, squash: [0.9, 0.9, 1.2] }), ball(0.16, 0, 0.95, 0.3, color, { tint: true }), cone(0.06, 0.15, 0, 0.93, 0.5, "#f0a030", { rot: [Math.PI / 2, 0, 0] }), box(0.06, 0.12, 0.1, 0, 1.1, 0.3, "#d93030"), cyl(0.025, 0.3, -0.1, 0, 0, "#f0a030"), cyl(0.025, 0.3, 0.1, 0, 0, "#f0a030"), box(0.3, 0.25, 0.1, 0, 0.6, -0.35, color, { tint: true, rot: [0.5, 0, 0] })] };
}

// ---------------------------------------------------------- creatures, robots
function creatures(): Draft[] {
  const out: Draft[] = [];
  for (const [n, c] of [["Green", "#5fbf6a"], ["Blue", "#4a90d9"], ["Red", "#d9534f"], ["Purple", "#9b59b6"], ["Gold", "#e8b93a"]] as const)
    out.push({ name: n + " Slime", category: "creature", tags: ["slime", "monster", "enemy", "blob", n.toLowerCase(), "fantasy"], description: "A bouncy slime monster.", behavior: "wander", parts: [ball(0.6, 0, 0.45, 0, c, { tint: true, squash: [1.1, 0.75, 1.1] }), ball(0.07, -0.2, 0.6, 0.5, "#111"), ball(0.07, 0.2, 0.6, 0.5, "#111")] });
  for (const [n, c] of [["Stone", "#8d8f93"], ["Moss", "#5d7a4a"], ["Lava", "#b5482a"]] as const)
    out.push({ name: n + " Golem", category: "creature", tags: ["golem", "monster", "enemy", "giant", n.toLowerCase(), "fantasy"], description: "A hulking golem built from boulders.", behavior: "wander", parts: [box(1.4, 1.6, 0.9, 0, 1.2, 0, c, { tint: true }), box(0.7, 0.7, 0.7, 0, 2.8, 0, c, { tint: true }), box(0.5, 1.8, 0.5, -1.0, 1.0, 0, c, { tint: true }), box(0.5, 1.8, 0.5, 1.0, 1.0, 0, c, { tint: true }), box(0.6, 1.2, 0.6, -0.4, 0, 0, c, { tint: true }), box(0.6, 1.2, 0.6, 0.4, 0, 0, c, { tint: true }), box(0.15, 0.1, 0.05, -0.15, 2.9, 0.36, "#ffcc33"), box(0.15, 0.1, 0.05, 0.15, 2.9, 0.36, "#ffcc33")] });
  for (const [n, c] of [["Black", "#2a2a30"], ["Red", "#8e2a2a"], ["Green", "#3a6b3a"]] as const) {
    const legs = [0, 1, 2, 3].flatMap((i) => [-1, 1].map((s) => tilt(box(0.9, 0.08, 0.08, s * 0.75, 0.45, (i - 1.5) * 0.25, c, { tint: true }), [0, 0, s * 0.5])));
    out.push({ name: n + " Spider", category: "creature", tags: ["spider", "monster", "enemy", "bug", n.toLowerCase()], description: "A big eight-legged spider.", behavior: "wander", parts: [ball(0.45, 0, 0.55, -0.2, c, { tint: true }), ball(0.3, 0, 0.55, 0.45, c, { tint: true }), ...legs, ball(0.05, -0.1, 0.62, 0.7, "#ff3b3b"), ball(0.05, 0.1, 0.62, 0.7, "#ff3b3b")] });
  }
  out.push({ name: "Skeleton", category: "creature", tags: ["skeleton", "undead", "enemy", "monster", "fantasy"], description: "A rattling skeleton warrior.", behavior: "wander", parts: [box(0.14, 0.85, 0.14, -0.15, 0, 0, "#e8e4d4", { tint: true }), box(0.14, 0.85, 0.14, 0.15, 0, 0, "#e8e4d4", { tint: true }), box(0.5, 0.7, 0.25, 0, 0.85, 0, "#e8e4d4", { tint: true }), ball(0.25, 0, 1.85, 0, "#f1eee2"), box(0.07, 0.07, 0.04, -0.09, 1.88, 0.23, "#111"), box(0.07, 0.07, 0.04, 0.09, 1.88, 0.23, "#111"), box(0.07, 0.7, 0.07, 0.4, 0.9, 0, "#e8e4d4"), box(0.07, 0.7, 0.07, -0.4, 0.9, 0, "#e8e4d4")] });
  for (const [n, c] of [["White", "#f2f4f8"], ["Teal", "#7fd8d0"]] as const)
    out.push({ name: n + " Ghost", category: "creature", tags: ["ghost", "spirit", "undead", "haunted", n.toLowerCase(), "fantasy"], description: "A floating ghost.", behavior: "wander", parts: [ball(0.5, 0, 1.4, 0, c, { tint: true }), cone(0.55, 1.1, 0, 0.1, 0, c, { tint: true, rot: [Math.PI, 0, 0] }), ball(0.07, -0.18, 1.5, 0.42, "#111"), ball(0.07, 0.18, 1.5, 0.42, "#111")] });
  for (const [n, c] of [["Red", "#b03a2e"], ["Green", "#2e8b57"], ["Blue", "#2e6db0"]] as const)
    out.push({ name: n + " Dragon", category: "creature", tags: ["dragon", "boss", "monster", "fire", n.toLowerCase(), "fantasy"], description: "A winged dragon.", behavior: "wander", parts: [box(1.2, 1.1, 3, 0, 0.9, 0, c, { tint: true }), box(0.7, 0.7, 0.9, 0, 1.7, 1.8, c, { tint: true }), box(0.4, 0.3, 0.5, 0, 1.55, 2.4, "#222"), cone(0.35, 2.2, 0, 1.0, -2.4, c, { tint: true, rot: [-Math.PI / 2, 0, 0] }), box(2.4, 0.06, 1.3, -1.7, 1.9, -0.2, "#6b1f1f", { rot: [0, 0, 0.3] }), box(2.4, 0.06, 1.3, 1.7, 1.9, -0.2, "#6b1f1f", { rot: [0, 0, -0.3] }), box(0.3, 0.9, 0.3, -0.45, 0, 0.8, c, { tint: true }), box(0.3, 0.9, 0.3, 0.45, 0, 0.8, c, { tint: true }), box(0.3, 0.9, 0.3, -0.45, 0, -0.8, c, { tint: true }), box(0.3, 0.9, 0.3, 0.45, 0, -0.8, c, { tint: true }), cone(0.1, 0.4, -0.2, 2.35, 1.7, "#e8e0c8"), cone(0.1, 0.4, 0.2, 2.35, 1.7, "#e8e0c8")] });
  return out;
}
function robots(): Draft[] {
  const out: Draft[] = [];
  for (const [n, c] of [["Silver", "#b8c0c8"], ["Orange", "#e07a2f"], ["Teal", "#2fa5a0"]] as const) {
    out.push({ name: n + " Box Bot", category: "robot", tags: ["robot", "bot", "android", "sci-fi", n.toLowerCase()], description: "A chunky boxy robot.", behavior: "wander", parts: [box(0.9, 0.9, 0.7, 0, 0.5, 0, c, { tint: true }), box(0.6, 0.45, 0.5, 0, 1.45, 0, c, { tint: true }), box(0.4, 0.1, 0.05, 0, 1.6, 0.27, "#5ff"), cyl(0.03, 0.3, 0, 1.9, 0, STEEL), ball(0.07, 0, 2.25, 0, "#f55"), box(0.25, 0.5, 0.25, -0.6, 0.6, 0, "#555"), box(0.25, 0.5, 0.25, 0.6, 0.6, 0, "#555"), box(0.3, 0.5, 0.3, -0.25, 0, 0, "#555"), box(0.3, 0.5, 0.3, 0.25, 0, 0, "#555")] });
    out.push({ name: n + " Wheel Bot", category: "robot", tags: ["robot", "bot", "rover", "sci-fi", n.toLowerCase()], description: "A rolling scout robot.", behavior: "wander", parts: [cyl(0.4, 0.3, 0, 0, 0, "#333"), box(0.7, 0.6, 0.7, 0, 0.3, 0, c, { tint: true }), ball(0.3, 0, 1.2, 0, c, { tint: true }), ball(0.09, 0, 1.25, 0.28, "#5ff"), cyl(0.02, 0.4, 0.15, 1.4, 0, STEEL)] });
    out.push({ name: n + " Drone", category: "robot", tags: ["robot", "drone", "flying", "sci-fi", n.toLowerCase()], description: "A hovering drone.", behavior: "wander", parts: [ball(0.35, 0, 1.6, 0, c, { tint: true, squash: [1, 0.6, 1] }), ring(0.55, 0, 1.75, 0, "#444", { rot: [Math.PI / 2, 0, 0] }), ball(0.08, 0, 1.55, 0.3, "#f55")] });
  }
  out.push({ name: "Mech Walker", category: "robot", tags: ["robot", "mech", "walker", "war", "sci-fi", "giant"], description: "A two-legged battle mech.", behavior: "wander", parts: [box(1.6, 1.3, 1.2, 0, 2.2, 0, "#6b7a8a", { tint: true }), box(0.8, 0.5, 0.7, 0, 3.55, 0, "#6b7a8a", { tint: true }), box(0.5, 0.15, 0.05, 0, 3.7, 0.36, "#ff6a3a"), box(0.5, 2.2, 0.5, -0.6, 0, 0, "#4a5560"), box(0.5, 2.2, 0.5, 0.6, 0, 0, "#4a5560"), box(0.35, 1.4, 0.35, -1.1, 2.0, 0.3, "#4a5560"), box(0.35, 1.4, 0.35, 1.1, 2.0, 0.3, "#4a5560")] });
  return out;
}

// --------------------------------------------------------------------- props
function props(): Draft[] {
  const out: Draft[] = [];
  const P = (name: string, tags: string[], description: string, parts: StorePart[], category: StoreCategory = "prop") => out.push({ name, category, tags, description, parts });
  for (const [n, c] of [["Wooden", "#9a6b3a"], ["Painted", "#b5543c"], ["Metal", "#7d8a96"]] as const)
    P(n + " Crate", ["crate", "box", "storage", "loot", n.toLowerCase()], "A sturdy storage crate.", [box(1, 1, 1, 0, 0, 0, c, { tint: true }), box(1.04, 0.1, 1.04, 0, 0.45, 0, "#5a3b22"), box(0.1, 1.04, 1.04, 0, 0, 0, "#5a3b22")]);
  for (const [n, c] of [["Oak", "#8a5a35"], ["Blue", "#2e6db0"], ["Red", "#b03a2e"]] as const)
    P(n + " Barrel", ["barrel", "storage", n.toLowerCase()], "A round barrel.", [cyl(0.45, 1.1, 0, 0, 0, c, { tint: true }), cyl(0.47, 0.08, 0, 0.25, 0, "#333"), cyl(0.47, 0.08, 0, 0.8, 0, "#333")]);
  P("Park Bench", ["bench", "seat", "park", "city"], "A wooden park bench.", [box(1.8, 0.1, 0.5, 0, 0.45, 0, WOOD, { tint: true }), box(1.8, 0.5, 0.08, 0, 0.55, -0.25, WOOD, { tint: true }), box(0.1, 0.45, 0.45, -0.8, 0, 0, DARK), box(0.1, 0.45, 0.45, 0.8, 0, 0, DARK)]);
  for (const [n, c] of [["Classic", "#2b2f33"], ["Green", "#2f6f4a"]] as const)
    P(n + " Street Lamp", ["lamp", "light", "street", "lamppost", "city", n.toLowerCase()], "A street lamp.", [cyl(0.1, 4, 0, 0, 0, c, { tint: true }), box(0.9, 0.08, 0.08, 0.35, 3.9, 0, c, { tint: true }), box(0.35, 0.18, 0.25, 0.8, 3.75, 0, "#fff3b0")]);
  for (const [n, c] of [["Wooden", "#9a6b3a"], ["White", "#f2f2f2"], ["Iron", "#2b2f33"]] as const)
    P(n + " Fence", ["fence", "barrier", "border", n.toLowerCase()], "A fence section.", [box(3, 0.1, 0.1, 0, 0.35, 0, c, { tint: true }), box(3, 0.1, 0.1, 0, 0.75, 0, c, { tint: true }), ...[-1.4, -0.7, 0, 0.7, 1.4].map((x) => box(0.12, 1.0, 0.12, x, 0, 0, c, { tint: true }))]);
  P("Wooden Table", ["table", "furniture", "indoor"], "A simple table.", [box(1.6, 0.1, 0.9, 0, 0.75, 0, WOOD, { tint: true }), ...[[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]].map(([x, z]) => box(0.1, 0.75, 0.1, x, 0, z, WOOD))]);
  P("Chair", ["chair", "seat", "furniture", "indoor"], "A wooden chair.", [box(0.5, 0.08, 0.5, 0, 0.45, 0, WOOD, { tint: true }), box(0.5, 0.6, 0.06, 0, 0.5, -0.22, WOOD, { tint: true }), ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => box(0.06, 0.45, 0.06, x, 0, z, WOOD))]);
  P("Bed", ["bed", "furniture", "sleep", "indoor"], "A bed with a pillow.", [box(1.1, 0.35, 2.1, 0, 0.2, 0, "#7a5a3a"), box(1.0, 0.2, 1.9, 0, 0.55, 0, "#d9e4ef", { tint: true }), box(0.7, 0.14, 0.4, 0, 0.75, -0.7, "#fff")]);
  P("Sofa", ["sofa", "couch", "furniture", "indoor"], "A comfy sofa.", [box(2, 0.5, 0.9, 0, 0.15, 0, "#7a5aa8", { tint: true }), box(2, 0.6, 0.25, 0, 0.5, -0.4, "#7a5aa8", { tint: true }), box(0.25, 0.5, 0.9, -1.0, 0.3, 0, "#6a4a98", { tint: true }), box(0.25, 0.5, 0.9, 1.0, 0.3, 0, "#6a4a98", { tint: true })]);
  for (const [n, c] of [["Red", "#c0392b"], ["Green", "#27ae60"], ["Blue", "#2980b9"], ["Yellow", "#f1c40f"]] as const)
    P(n + " Market Stall", ["stall", "market", "shop", "trader", "lagos", n.toLowerCase()], "A market stall with a striped awning.", [box(2.4, 0.9, 1.1, 0, 0, 0, WOOD), box(2.5, 0.1, 1.3, 0, 0.9, 0, "#b88a52"), cyl(0.05, 2.2, -1.1, 0, -0.5, WOOD), cyl(0.05, 2.2, 1.1, 0, -0.5, WOOD), box(2.6, 0.1, 1.6, 0, 2.2, -0.2, c, { tint: true, rot: [0.25, 0, 0] }), ball(0.15, -0.6, 1.1, 0, "#e67e22"), ball(0.15, -0.3, 1.1, 0.1, "#27ae60"), ball(0.15, 0.2, 1.1, 0, "#c0392b"), ball(0.15, 0.6, 1.1, 0.1, "#f1c40f")]);
  P("Road Sign", ["sign", "signpost", "road", "city"], "A road sign post.", [cyl(0.05, 2.4, 0, 0, 0, STEEL), box(0.8, 0.8, 0.05, 0, 1.7, 0, "#c0392b", { tint: true }), box(0.6, 0.12, 0.06, 0, 2.05, 0.02, "#fff")]);
  P("Wooden Signpost", ["sign", "signpost", "direction", "village"], "A directional signpost.", [cyl(0.07, 2, 0, 0, 0, WOOD), box(1, 0.3, 0.06, 0.3, 1.5, 0, "#b88a52", { tint: true }), box(1, 0.3, 0.06, -0.3, 1.1, 0, "#b88a52", { tint: true })]);
  P("Trash Bin", ["bin", "trash", "rubbish", "city"], "A street trash bin.", [cyl(0.35, 0.9, 0, 0, 0, "#2f6f4a", { tint: true }), cyl(0.38, 0.08, 0, 0.9, 0, "#245a3c")]);
  P("Fire Hydrant", ["hydrant", "fire", "city", "street"], "A red fire hydrant.", [cyl(0.2, 0.7, 0, 0, 0, "#c0392b", { tint: true }), ball(0.2, 0, 0.75, 0, "#c0392b", { tint: true }), cyl(0.08, 0.3, 0.25, 0.4, 0, "#c0392b", { rot: [0, 0, Math.PI / 2] })]);
  P("Stone Fountain", ["fountain", "water", "park", "plaza", "landmark"], "A plaza fountain.", [cyl(1.6, 0.5, 0, 0, 0, STONE, { tint: true }), cyl(1.4, 0.1, 0, 0.5, 0, "#5aa7d8"), cyl(0.3, 1.4, 0, 0.5, 0, STONE), cyl(0.8, 0.2, 0, 1.6, 0, STONE), ball(0.25, 0, 2.0, 0, "#8fd0f2")]);
  P("Stone Well", ["well", "water", "village", "medieval"], "A village well.", [cyl(0.7, 0.8, 0, 0, 0, STONE, { tint: true }), cyl(0.5, 0.05, 0, 0.78, 0, "#1c2b38"), box(0.1, 1.6, 0.1, -0.7, 0.8, 0, WOOD), box(0.1, 1.6, 0.1, 0.7, 0.8, 0, WOOD), box(1.8, 0.15, 1.2, 0, 2.3, 0, "#7a3b2e", { rot: [0, 0, 0] })]);
  P("Campfire", ["campfire", "fire", "camp", "light", "outdoor"], "A crackling campfire.", [ring(0.5, 0, 0.1, 0, STONE, { rot: [Math.PI / 2, 0, 0] }), box(0.8, 0.12, 0.12, 0, 0.15, 0, "#5a3b22", { rot: [0, 0.5, 0] }), box(0.8, 0.12, 0.12, 0, 0.15, 0, "#5a3b22", { rot: [0, -0.5, 0] }), cone(0.3, 0.8, 0, 0.2, 0, "#ff8c1a"), cone(0.17, 0.55, 0, 0.3, 0, "#ffd23a")]);
  for (const [n, c] of [["Canvas", "#d9c9a3"], ["Red", "#c0392b"], ["Green", "#3f7f3a"]] as const)
    P(n + " Tent", ["tent", "camp", "outdoor", n.toLowerCase()], "A camping tent.", [tilt(box(1.7, 0.08, 2.2, -0.55, 0.9, 0, c, { tint: true }), [0, 0, 0.9]), tilt(box(1.7, 0.08, 2.2, 0.55, 0.9, 0, c, { tint: true }), [0, 0, -0.9]), box(0.05, 0.9, 1.0, 0, 0, 1.12, "#222")]);
  P("Statue", ["statue", "monument", "landmark", "plaza"], "A stone statue on a pedestal.", [box(1.2, 1, 1.2, 0, 0, 0, STONE, { tint: true }), box(0.5, 1.2, 0.3, 0, 1, 0, "#b8bcc2"), ball(0.22, 0, 2.4, 0, "#b8bcc2"), box(0.15, 0.8, 0.15, 0.4, 1.2, 0, "#b8bcc2")]);
  for (const [n, k] of [["Small", 0.6], ["Medium", 1], ["Large", 1.9]] as const)
    P(n + " Rock", ["rock", "boulder", "stone", "nature", n.toLowerCase()], "A natural rock.", scaleParts([ball(0.7, 0, 0.45, 0, "#8a8d91", { tint: true, squash: [1.2, 0.7, 1] }), ball(0.4, 0.6, 0.3, 0.2, "#7b7e82", { tint: true })], k));
  P("Plank Bridge", ["bridge", "crossing", "river", "wood"], "A wooden bridge section.", [...[-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((z) => box(2.2, 0.12, 0.55, 0, 0.5, z, WOOD, { tint: true })), box(0.12, 1, 4, -1.05, 0.5, 0, "#5a3b22"), box(0.12, 1, 4, 1.05, 0.5, 0, "#5a3b22")]);
  P("Stone Stairs", ["stairs", "steps", "climb", "level"], "Five stone steps.", [0, 1, 2, 3, 4].map((i) => box(2, 0.3 * (i + 1), 0.6, 0, 0, i * 0.6 - 1.2, STONE, { tint: i === 0 })));
  P("Wooden Gate", ["gate", "door", "entrance", "fence"], "A farm gate.", [box(0.15, 1.6, 0.15, -1.1, 0, 0, "#5a3b22"), box(0.15, 1.6, 0.15, 1.1, 0, 0, "#5a3b22"), box(2.0, 0.1, 0.08, 0, 0.4, 0, WOOD, { tint: true }), box(2.0, 0.1, 0.08, 0, 0.9, 0, WOOD, { tint: true }), box(2.0, 0.1, 0.08, 0, 1.35, 0, WOOD, { tint: true })]);
  P("Mailbox", ["mailbox", "post", "street", "suburb"], "A street mailbox.", [cyl(0.05, 1, 0, 0, 0, STEEL), box(0.4, 0.3, 0.6, 0, 1.0, 0, "#2e6db0", { tint: true })]);
  P("Traffic Cone", ["cone", "traffic", "road", "construction"], "An orange traffic cone.", [box(0.5, 0.05, 0.5, 0, 0, 0, "#222"), cone(0.2, 0.65, 0, 0.05, 0, "#ff7a1a", { tint: true }), cyl(0.12, 0.1, 0, 0.35, 0, "#fff")]);
  P("Road Barrier", ["barrier", "roadblock", "construction", "road"], "A striped road barrier.", [box(2, 0.25, 0.2, 0, 0.7, 0, "#fff"), box(0.4, 0.25, 0.22, -0.6, 0.7, 0, "#e74c3c", { tint: true }), box(0.4, 0.25, 0.22, 0.6, 0.7, 0, "#e74c3c", { tint: true }), box(0.1, 0.7, 0.1, -0.85, 0, 0, STEEL), box(0.1, 0.7, 0.1, 0.85, 0, 0, STEEL)]);
  P("Billboard", ["billboard", "advert", "sign", "city"], "A roadside billboard.", [cyl(0.15, 4, -1.5, 0, 0, STEEL), cyl(0.15, 4, 1.5, 0, 0, STEEL), box(4.4, 2.2, 0.2, 0, 4, 0, "#2e86c1", { tint: true })]);
  P("Bus Stop", ["busstop", "shelter", "transport", "city", "lagos"], "A bus stop shelter.", [box(3, 0.1, 1.4, 0, 2.4, 0, "#2b2f33"), box(0.1, 2.4, 0.1, -1.4, 0, -0.6, STEEL), box(0.1, 2.4, 0.1, 1.4, 0, -0.6, STEEL), box(2.8, 1.4, 0.05, 0, 0.9, -0.65, GLASS), box(2, 0.1, 0.4, 0, 0.5, -0.3, WOOD)]);
  for (const [n, c] of [["Blue", "#2e6db0"], ["Red", "#b03a2e"], ["Green", "#2e8b57"], ["Orange", "#e07a2f"]] as const)
    P(n + " Shipping Container", ["container", "cargo", "shipping", "industrial", "port", n.toLowerCase()], "A shipping container.", [box(2.4, 2.6, 6, 0, 0, 0, c, { tint: true }), ...[-2.5, -1.25, 0, 1.25, 2.5].map((z) => box(2.44, 2.5, 0.08, 0, 0.05, z, "#1b1b1b"))]);
  P("Tire Stack", ["tire", "tyre", "garage", "junk"], "A stack of tires.", [0, 1, 2].map((i) => cyl(0.45, 0.28, 0, i * 0.28, 0, "#222")));
  P("Hay Bale", ["hay", "bale", "farm", "rural"], "A round hay bale.", [{ ...wheel(0.7, 1.0, 0, 0, "#d9bd5a"), tint: true }]);
  P("Scarecrow", ["scarecrow", "farm", "field"], "A field scarecrow.", [cyl(0.05, 2, 0, 0, 0, WOOD), box(1.4, 0.07, 0.07, 0, 1.4, 0, WOOD), box(0.45, 0.7, 0.2, 0, 1.0, 0, "#b5543c", { tint: true }), ball(0.2, 0, 1.95, 0, "#e8d9a0"), cone(0.3, 0.3, 0, 2.05, 0, "#7a5a2a")]);
  P("Gravestone", ["grave", "tomb", "graveyard", "spooky"], "A weathered gravestone.", [box(0.7, 1, 0.18, 0, 0, 0, "#8d8f93", { tint: true }), ball(0.35, 0, 1.0, 0, "#8d8f93", { tint: true, squash: [1, 0.5, 0.3] })]);
  P("Wooden Torch Post", ["torch", "light", "fire", "dungeon", "fantasy"], "A standing torch.", [cyl(0.06, 1.8, 0, 0, 0, WOOD), cone(0.2, 0.5, 0, 1.8, 0, "#ff8c1a"), cone(0.1, 0.35, 0, 1.9, 0, "#ffd23a")]);
  P("Treasure Chest", ["chest", "treasure", "loot", "gold", "fantasy"], "A locked treasure chest.", [box(1.1, 0.6, 0.7, 0, 0, 0, WOOD, { tint: true }), cyl(0.35, 1.1, 0, 0.6, 0, "#7a4a28", { rot: [0, 0, Math.PI / 2] }), box(0.18, 0.25, 0.08, 0, 0.5, 0.36, GOLD)]);
  return out;
}

// --------------------------------------------------------------- terrain
function terrain(): Draft[] {
  const out: Draft[] = [];
  const T = (name: string, tags: string[], description: string, parts: StorePart[]) => out.push({ name, category: "terrain", tags, description, parts });
  for (const [n, c] of [["Grass", "#4f9a4a"], ["Dirt", "#8a6a45"], ["Sand", "#dcc48f"], ["Snow", "#eef3f7"], ["Stone", "#7d8084"], ["Water", "#3a86c8"], ["Lava", "#d9531e"]] as const)
    T(n + " Tile", ["ground", "tile", "floor", n.toLowerCase(), "biome"], "An 8x8 " + n.toLowerCase() + " ground tile.", [box(8, 0.2, 8, 0, 0, 0, c, { tint: true })]);
  T("Straight Road", ["road", "street", "asphalt", "city", "lagos"], "A straight road with lane markings.", [box(8, 0.12, 3.4, 0, 0, 0, "#33393f", { tint: true }), ...[-3, -1, 1, 3].map((x) => box(1.1, 0.02, 0.14, x, 0.12, 0, "#f4f4f4"))]);
  T("Road Crossing", ["road", "crossing", "junction", "intersection", "street", "city"], "A four-way road junction.", [box(3.4, 0.12, 8, 0, 0, 0, "#33393f", { tint: true }), box(8, 0.12, 3.4, 0, 0.001, 0, "#33393f", { tint: true })]);
  T("Dirt Path", ["path", "trail", "village", "road"], "A winding dirt path section.", [box(6, 0.1, 1.6, 0, 0, 0, "#9a7b52", { tint: true })]);
  T("Sidewalk", ["sidewalk", "pavement", "city", "walkway"], "A paved sidewalk.", [box(6, 0.22, 1.4, 0, 0, 0, "#b9bcc0", { tint: true })]);
  T("Raised Platform", ["platform", "stage", "level", "ledge"], "A solid raised platform.", [box(4, 1, 4, 0, 0, 0, "#7d8084", { tint: true })]);
  T("Grassy Hill", ["hill", "mound", "nature", "landscape"], "A rolling green hill.", [ball(4, 0, 0, 0, "#58a24f", { tint: true, squash: [1.4, 0.55, 1.4] })]);
  T("Mountain", ["mountain", "peak", "nature", "landscape", "snow"], "A tall snow-capped mountain.", [cone(7, 12, 0, 0, 0, "#6e7176", { tint: true }), cone(2.3, 4, 0, 8, 0, "#f4f8fb")]);
  T("Pond", ["pond", "lake", "water", "nature"], "A small pond.", [cyl(3, 0.12, 0, 0, 0, "#3a86c8", { tint: true }), ring(3, 0, 0.1, 0, "#7d8084", { rot: [Math.PI / 2, 0, 0] })]);
  T("River Segment", ["river", "stream", "water", "nature"], "A section of river.", [box(3, 0.1, 8, 0, 0, 0, "#3a86c8", { tint: true })]);
  T("Stone Wall", ["wall", "barrier", "castle", "defense"], "A castle wall section.", [box(6, 3, 0.8, 0, 0, 0, "#8d8f93", { tint: true }), ...[-2.5, -1.25, 0, 1.25, 2.5].map((x) => box(0.7, 0.5, 0.8, x, 3, 0, "#8d8f93", { tint: true }))]);
  T("Cliff Block", ["cliff", "rock", "wall", "nature", "level"], "A craggy cliff block.", [box(5, 4, 4, 0, 0, 0, "#7a6a58", { tint: true }), box(3, 2, 3, 0.5, 4, 0, "#85755f", { tint: true })]);
  T("Ramp", ["ramp", "slope", "jump", "level"], "A gentle ramp.", [tilt(box(4, 0.3, 4.4, 0, 1.0, 0, "#9a8a70", { tint: true }), [0.45, 0, 0]), box(4, 0.2, 0.2, 0, 0, 2, "#7d8084")]);
  T("Pillar", ["pillar", "column", "ruins", "ancient"], "A tall stone pillar.", [cyl(0.5, 4, 0, 0, 0, "#b8bcc2", { tint: true }), box(1.3, 0.3, 1.3, 0, 4, 0, "#a0a4aa", { tint: true })]);
  T("Sandy Dune", ["dune", "desert", "sand", "landscape"], "A sand dune.", [ball(3.5, 0, 0, 0, "#dcc48f", { tint: true, squash: [1.6, 0.45, 1.1] })]);
  T("Ice Spike", ["ice", "crystal", "snow", "winter"], "A jagged ice spike.", [cone(0.9, 3.4, 0, 0, 0, "#bfe6f5", { tint: true }), cone(0.55, 2.2, 0.9, 0, 0.3, "#a9d9ec", { tint: true })]);
  T("Crystal Cluster", ["crystal", "gem", "cave", "fantasy", "magic"], "A glowing crystal cluster.", [cone(0.5, 2.2, 0, 0, 0, "#a58add", { tint: true }), cone(0.35, 1.5, 0.6, 0, 0.2, "#8d77d0", { tint: true }), cone(0.3, 1.2, -0.5, 0, 0.3, "#b79aea", { tint: true })]);
  return out;
}

// ---------------------------------------------- collectibles, weapons, goals
function collectibles(): Draft[] {
  const out: Draft[] = [];
  const C = (name: string, tags: string[], description: string, parts: StorePart[]) => out.push({ name, category: "collectible", tags: [...tags, "pickup", "collect", "item"], description, parts, behavior: "collectible" });
  C("Gold Coin", ["coin", "gold", "money", "currency"], "A spinning gold coin.", [disc(0.35, 0.1, 0, 0.9, 0, GOLD, { tint: true })]);
  for (const [n, c] of [["Ruby", "#d9304f"], ["Emerald", "#2fbf71"], ["Sapphire", "#2f6fd9"], ["Amethyst", "#9b59d9"]] as const)
    C(n + " Gem", ["gem", "jewel", "crystal", n.toLowerCase()], "A sparkling " + n.toLowerCase() + ".", [box(0.35, 0.35, 0.35, 0, 0.7, 0, c, { tint: true, rot: [Math.PI / 4, Math.PI / 4, 0] })]);
  C("Golden Key", ["key", "unlock", "gold"], "A golden key.", [ring(0.22, 0, 1.0, 0, GOLD, { tint: true }), box(0.08, 0.5, 0.08, 0, 0.45, 0, GOLD, { tint: true }), box(0.2, 0.08, 0.08, 0.1, 0.5, 0, GOLD, { tint: true })]);
  C("Star", ["star", "bonus", "points"], "A bonus star.", [box(0.7, 0.18, 0.12, 0, 1.0, 0, "#ffd23a", { tint: true }), box(0.7, 0.18, 0.12, 0, 1.0, 0, "#ffd23a", { tint: true, rot: [0, 0, 1.05] }), box(0.7, 0.18, 0.12, 0, 1.0, 0, "#ffd23a", { tint: true, rot: [0, 0, -1.05] })]);
  C("Heart", ["heart", "health", "life", "medkit"], "A health heart.", [ball(0.22, -0.16, 1.05, 0, "#e5384f", { tint: true }), ball(0.22, 0.16, 1.05, 0, "#e5384f", { tint: true }), box(0.3, 0.3, 0.2, 0, 0.7, 0, "#e5384f", { tint: true, rot: [0, 0, Math.PI / 4] })]);
  for (const [n, c] of [["Health", "#e5384f"], ["Mana", "#3a8bff"], ["Speed", "#38d96f"]] as const)
    C(n + " Potion", ["potion", "bottle", "magic", n.toLowerCase()], "A " + n.toLowerCase() + " potion.", [ball(0.25, 0, 0.55, 0, c, { tint: true }), cyl(0.1, 0.3, 0, 0.75, 0, "#d9e4ef"), cyl(0.12, 0.08, 0, 1.05, 0, "#8a5a35")]);
  C("Apple", ["apple", "food", "fruit"], "A red apple.", [ball(0.25, 0, 0.8, 0, "#d9302f", { tint: true }), box(0.04, 0.15, 0.04, 0, 1.0, 0, "#5a3b22")]);
  C("Gold Bar", ["gold", "bar", "treasure", "loot"], "A bar of gold.", [box(0.7, 0.25, 0.35, 0, 0.6, 0, GOLD, { tint: true })]);
  C("Magic Orb", ["orb", "magic", "power", "fantasy"], "A glowing orb of power.", [ball(0.3, 0, 1.0, 0, "#6fd3ff", { tint: true }), ring(0.45, 0, 1.0, 0, "#c9f1ff", { rot: [Math.PI / 2.4, 0, 0] })]);
  C("Treasure Pouch", ["pouch", "bag", "loot", "treasure"], "A pouch of gold.", [ball(0.3, 0, 0.5, 0, "#8a5a35", { tint: true, squash: [1, 1.1, 1] }), cyl(0.12, 0.15, 0, 0.75, 0, "#6b4a2a")]);
  return out;
}
function weapons(): Draft[] {
  const out: Draft[] = [];
  const W = (name: string, tags: string[], description: string, parts: StorePart[]) => out.push({ name, category: "weapon", tags: [...tags, "weapon", "tool", "item"], description, parts });
  for (const [n, c] of [["Iron", "#aeb6bf"], ["Gold", GOLD], ["Obsidian", "#2a2733"]] as const)
    W(n + " Sword", ["sword", "blade", n.toLowerCase(), "melee"], "A " + n.toLowerCase() + " sword.", [box(0.12, 1.5, 0.04, 0, 0.9, 0, c, { tint: true }), box(0.5, 0.1, 0.1, 0, 0.85, 0, "#7a5a2a"), box(0.1, 0.4, 0.1, 0, 0.45, 0, "#5a3b22")]);
  W("Battle Axe", ["axe", "melee", "lumber"], "A heavy axe.", [cyl(0.05, 1.6, 0, 0, 0, WOOD), box(0.6, 0.45, 0.06, 0.28, 1.15, 0, STEEL, { tint: true })]);
  W("War Hammer", ["hammer", "melee", "mace"], "A war hammer.", [cyl(0.05, 1.5, 0, 0, 0, WOOD), box(0.6, 0.3, 0.3, 0, 1.4, 0, STEEL, { tint: true })]);
  W("Pickaxe", ["pickaxe", "mining", "tool"], "A mining pickaxe.", [cyl(0.05, 1.4, 0, 0, 0, WOOD), tilt(box(0.9, 0.09, 0.09, 0, 1.4, 0, STEEL, { tint: true }), [0, 0, 0])]);
  W("Wizard Staff", ["staff", "magic", "wizard", "wand"], "A staff topped with a gem.", [cyl(0.05, 1.9, 0, 0, 0, WOOD), ball(0.14, 0, 2.05, 0, "#7fd1ff", { tint: true })]);
  W("Wooden Bow", ["bow", "ranged", "archer"], "A hunting bow.", [ring(0.6, 0, 1.0, 0, "#8a5a35", { tint: true, rot: [0, 0, 0] }), box(0.02, 1.2, 0.02, 0.5, 0.4, 0, "#ddd")]);
  W("Round Shield", ["shield", "defense", "armor"], "A round shield.", [disc(0.5, 0.1, 0, 0.9, 0, "#b5543c", { tint: true }), ball(0.12, 0, 0.9, 0.07, GOLD)]);
  W("Spear", ["spear", "melee", "polearm"], "A long spear.", [cyl(0.04, 2.2, 0, 0, 0, WOOD), cone(0.08, 0.35, 0, 2.2, 0, STEEL, { tint: true })]);
  W("Hand Torch", ["torch", "light", "fire"], "A handheld torch.", [cyl(0.05, 0.9, 0, 0, 0, WOOD), cone(0.12, 0.3, 0, 0.9, 0, "#ff8c1a"), cone(0.07, 0.2, 0, 0.95, 0, "#ffd23a")]);
  return out;
}
function gameplay(): Draft[] {
  const out: Draft[] = [];
  const G = (name: string, tags: string[], description: string, parts: StorePart[], behavior?: Behavior) => out.push({ name, category: "gameplay", tags: [...tags, "gameplay"], description, parts, behavior });
  G("Goal Flag", ["goal", "flag", "finish", "win", "checkpoint"], "Touch it after collecting everything to win.", [cyl(0.06, 3, 0, 0, 0, STEEL), box(1.1, 0.7, 0.04, 0.55, 2.2, 0, "#2fbf71", { tint: true }), cyl(0.4, 0.15, 0, 0, 0, "#7d8084")], "goal");
  for (const [n, c] of [["Blue", "#3a8bff"], ["Purple", "#9b59d9"], ["Green", "#38d96f"]] as const)
    G(n + " Exit Portal", ["goal", "portal", "exit", "win", "gate", "magic", n.toLowerCase()], "A glowing portal. Step through to finish.", [ring(1.3, 0, 1.6, 0, c, { tint: true }), ball(0.9, 0, 1.6, 0, c, { tint: true, squash: [1, 1.3, 0.08] }), cyl(1.1, 0.2, 0, 0, 0, "#444")], "goal");
  G("Finish Line", ["goal", "finish", "race", "win"], "A checkered finish arch.", [cyl(0.1, 3.2, -1.6, 0, 0, STEEL), cyl(0.1, 3.2, 1.6, 0, 0, STEEL), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.55, 0.5, 0.1, -1.4 + i * 0.56, 3.0, 0, i % 2 ? "#111" : "#f4f4f4"))], "goal");
  G("Spike Trap", ["trap", "hazard", "spikes", "danger"], "A patch of metal spikes.", [box(2, 0.15, 2, 0, 0, 0, "#444"), ...[-0.6, 0, 0.6].flatMap((x) => [-0.6, 0, 0.6].map((z) => cone(0.14, 0.5, x, 0.15, z, STEEL)))]);
  G("Lava Pit", ["lava", "hazard", "danger", "fire"], "A pool of molten lava.", [cyl(2, 0.12, 0, 0, 0, "#e0531a", { tint: true }), ring(2, 0, 0.1, 0, "#3a2a22", { rot: [Math.PI / 2, 0, 0] })]);
  G("Checkpoint Arch", ["checkpoint", "arch", "save", "start"], "A checkpoint arch.", [box(0.3, 3, 0.3, -1.4, 0, 0, "#7d8084"), box(0.3, 3, 0.3, 1.4, 0, 0, "#7d8084"), box(3.1, 0.35, 0.35, 0, 3, 0, "#f2c230", { tint: true })]);
  return out;
}

export function buildStarterLibrary(): StoreItem[] {
  const seen = new Set<string>();
  const drafts: Draft[] = [];
  for (const style of ["Bungalow", "Two-Storey House", "Shop", "Round Hut", "Watch Tower", "Warehouse", "Apartment Block", "Villa", "Cottage"]) for (const p of PALETTES) drafts.push(house(style, p));
  drafts.push(...landmarks());
  for (const sp of ["Pine", "Oak", "Palm", "Birch", "Baobab", "Fantasy"]) for (const [lab, k] of [["Small", 0.65], ["Medium", 1], ["Tall", 1.6]] as const) drafts.push(tree(sp, k, lab));
  for (const sp of ["Bush", "Cactus", "Hedge", "Flower Bed"]) drafts.push(tree(sp, 1, ""));
  const cars: [string, [string, string][]][] = [
    ["Sedan", [["Red", "#c0392b"], ["Blue", "#2e6db0"], ["White", "#ecf0f1"], ["Black", "#23272b"], ["Silver", "#aeb6bf"]]],
    ["Hatchback", [["Green", "#2e8b57"], ["Orange", "#e07a2f"], ["Teal", "#2fa5a0"]]],
    ["Pickup", [["Red", "#b03a2e"], ["Grey", "#7d8a96"], ["Blue", "#2e6db0"]]],
    ["Danfo Bus", [["Yellow", "#f2c230"]]],
    ["City Bus", [["Green", "#2e8b57"], ["Blue", "#2e6db0"], ["Red", "#c0392b"]]],
    ["Truck", [["Red", "#b03a2e"], ["Blue", "#2e6db0"], ["Orange", "#e07a2f"]]],
    ["Taxi", [["Yellow", "#f2c230"]]],
    ["Sports Car", [["Red", "#d9304f"], ["Yellow", "#f2c230"], ["Black", "#23272b"], ["Blue", "#2e6db0"]]],
    ["Keke Napep", [["Yellow", "#f2c230"]]],
    ["Okada", [["Red", "#c0392b"], ["Black", "#23272b"], ["Blue", "#2e6db0"]]],
    ["Delivery Van", [["White", "#ecf0f1"], ["Blue", "#2e6db0"], ["Green", "#2e8b57"]]],
  ];
  for (const [type, colors] of cars) for (const [n, c] of colors) drafts.push(vehicle(type, c, n));
  for (const r of ROLES) for (const [sn, sc] of SKINS) drafts.push(person(r, sn, sc));
  const palettes: Record<string, [string, string][]> = {
    Dog: [["Brown", "#a8743c"], ["Black", "#2b2b30"], ["White", "#f1ede4"]], Cat: [["Grey", "#8f8f95"], ["Orange", "#d98a3a"], ["Black", "#25252a"]],
    Cow: [["White", "#f2f2f2"], ["Brown", "#8a5a35"]], Goat: [["Cream", "#e9e2d0"], ["Brown", "#8a6a45"]], Horse: [["Bay", "#7a4a2a"], ["Black", "#25252a"], ["White", "#f1ede4"]],
    Sheep: [["White", "#f4f1ea"]], Pig: [["Pink", "#f0a9b0"]], Deer: [["Tan", "#a9794a"]], Wolf: [["Grey", "#707880"], ["White", "#e8ecef"]],
  };
  for (const a of ANIMALS) for (const [cn, cc] of palettes[a.name]) drafts.push(quadruped(a, cc, cn, palettes[a.name].length > 1 ? cn + " " + a.name : a.name));
  for (const [n, c] of [["White", "#f4f1ea"], ["Brown", "#a8743c"], ["Black", "#2b2b30"]] as const) drafts.push(chicken(c, n));
  drafts.push(...creatures(), ...robots(), ...props(), ...terrain(), ...collectibles(), ...weapons(), ...gameplay());
  return drafts.map((d) => finish(d, seen));
}
