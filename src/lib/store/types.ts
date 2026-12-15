// Nexus Store: every game ingredient is an *assembly* of simple shapes plus an
// optional behaviour. Assemblies render in the editor, play in the in-app
// player and export to Godot with no extra conversion, and the AI can read,
// edit and invent them as plain JSON.

import type { Behavior, PrimitiveShape, Vec3 } from "../engine/sceneDocument.ts";

export type StorePart = {
  shape: PrimitiveShape;
  position: Vec3; // item-local, y = 0 is the ground
  scale: Vec3;
  rotation: Vec3;
  color: string; // #RRGGBB
  tint?: boolean; // main body colour: the part recoloured when an item is "tinted"
};

export type StoreCategory =
  | "building" | "vegetation" | "vehicle" | "character" | "animal" | "creature" | "robot"
  | "prop" | "terrain" | "collectible" | "weapon" | "gameplay";

export const STORE_CATEGORIES: { id: StoreCategory; label: string }[] = [
  { id: "building", label: "Buildings" },
  { id: "vegetation", label: "Plants & trees" },
  { id: "vehicle", label: "Vehicles" },
  { id: "character", label: "Characters" },
  { id: "animal", label: "Animals" },
  { id: "creature", label: "Creatures" },
  { id: "robot", label: "Robots" },
  { id: "prop", label: "Props" },
  { id: "terrain", label: "Terrain & roads" },
  { id: "collectible", label: "Collectibles" },
  { id: "weapon", label: "Weapons & tools" },
  { id: "gameplay", label: "Gameplay pieces" },
];

export type StoreItem = {
  id: string;
  name: string;
  category: StoreCategory;
  tags: string[];
  description: string;
  parts: StorePart[];
  behavior?: Behavior;
  source: "starter" | "ai" | "user";
  derivedFrom?: string; // id of the item this was edited from
  license: string;
  size: { w: number; h: number; d: number };
  footprint: number; // ground radius used by the layout engine
};

export const MAX_PARTS = 40;
