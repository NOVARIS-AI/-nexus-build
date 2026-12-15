// Nexus Scene Document: the engine-neutral source of truth for a game scene.
//
// The Three.js editor, the in-app player and the Godot exporter all read this
// format. No engine owns it, so a project is never locked to one runtime.

import type { SceneObject, WorldPlan } from "../worldGeneration";
import { apply3, eulerXYZ, type Vec3 } from "./math.ts";

export type { Vec3 } from "./math.ts";
export type PrimitiveShape = "box" | "sphere" | "cylinder" | "cone" | "torus" | "plane";
export type EntityRole = "ground" | "road" | "building" | "vegetation" | "vehicle" | "prop";
export type BodyType = "static" | "none";
// wander: the group strolls around its spot (no collision). collectible: the
// player picks it up by touching it. goal: touch it, once everything is
// collected, to win.
export type Behavior = "wander" | "collectible" | "goal";
export const BEHAVIORS: Behavior[] = ["wander", "collectible", "goal"];

export type NexusEntity = {
  id: string;
  name: string;
  role: EntityRole;
  shape: PrimitiveShape;
  // Rotation is Euler XYZ in radians. Scale is applied to the shape's base
  // geometry (see BASE_GEOMETRY). Positions are world space.
  transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
  material: { color: string };
  physics: { body: BodyType };
  // Entities sharing a group move and behave as one object (an NPC, a coin).
  group?: string;
  behavior?: Behavior;
};

export type NexusSceneDocument = {
  schema: "nexus.scene";
  version: 1;
  title: string;
  environment: { lighting: "day" | "sunset" | "night"; skyColor: string };
  spawn: Vec3;
  entities: NexusEntity[];
};

// Base geometry the editor uses for each shape before scale is applied.
// Every runtime must use the same dimensions so games match the editor.
export const BASE_GEOMETRY = {
  box: { size: [1, 1, 1] as Vec3 },
  sphere: { radius: 0.65 },
  cylinder: { radius: 0.55, height: 1.2 },
  cone: { radius: 0.7, height: 1.4 },
  torus: { ringRadius: 0.55, tubeRadius: 0.18 },
  plane: { size: [1.5, 1.5] as [number, number] },
} as const;

// Full bounding size of each shape at scale 1, in its own local axes.
export const SHAPE_EXTENTS: Record<PrimitiveShape, Vec3> = {
  box: [1, 1, 1],
  sphere: [1.3, 1.3, 1.3],
  cylinder: [1.1, 1.2, 1.1],
  cone: [1.4, 1.4, 1.4],
  torus: [1.46, 1.46, 0.36],
  plane: [1.5, 1.5, 0.02],
};

// Collision box (local axes, before the entity's rotation) shared by the
// in-app player and the Godot exporter.
export function collisionBox(e: Pick<NexusEntity, "shape" | "transform">): Vec3 {
  const s = e.transform.scale, x = SHAPE_EXTENTS[e.shape];
  return [x[0] * s[0], x[1] * s[1], x[2] * s[2]];
}

export type Aabb = { min: Vec3; max: Vec3 };

// World-space axis-aligned box that contains the entity's rotated collision box.
export function worldAabb(e: Pick<NexusEntity, "shape" | "transform">): Aabb {
  const [w, h, d] = collisionBox(e);
  const rot = eulerXYZ(e.transform.rotation), p = e.transform.position;
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = apply3(rot, [sx * w / 2, sy * h / 2, sz * d / 2]);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i] + c[i]); max[i] = Math.max(max[i], p[i] + c[i]); }
  }
  return { min, max };
}

export type GroupInfo = { id: string; behavior?: Behavior; anchor: Vec3; members: NexusEntity[]; bounds: Aabb };

// A group's anchor is the centre of its members' footprint on the ground.
// Deriving it (instead of storing it) keeps editing a single member safe.
export function collectGroups(entities: NexusEntity[]): GroupInfo[] {
  const map = new Map<string, NexusEntity[]>();
  for (const e of entities) if (e.group) map.set(e.group, [...(map.get(e.group) ?? []), e]);
  return [...map].map(([id, members]) => {
    const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const m of members) {
      const b = worldAabb(m);
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); }
    }
    return { id, behavior: members.find((m) => m.behavior)?.behavior, anchor: [(min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2] as Vec3, members, bounds: { min, max } };
  });
}

const KIND_TO_SHAPE: Record<SceneObject["kind"], PrimitiveShape> = {
  building: "box", tree: "cone", road: "box", car: "box", cube: "box",
  sphere: "sphere", cylinder: "cylinder", cone: "cone", torus: "torus", plane: "plane",
};
const KIND_TO_ROLE: Record<SceneObject["kind"], EntityRole> = {
  building: "building", tree: "vegetation", road: "road", car: "vehicle", cube: "prop",
  sphere: "prop", cylinder: "prop", cone: "prop", torus: "prop", plane: "prop",
};
const SKY: Record<"day" | "sunset" | "night", string> = { day: "#7fb2e5", sunset: "#e59a6b", night: "#0f1626" };

// Floor the editor draws under every scene: 40x40 at y = -0.16.
const GROUND_COLOR = "#263c35";

export function fromEditorScene(input: {
  title: string;
  objects: SceneObject[];
  plan?: Pick<WorldPlan, "lighting" | "spawnPoint"> | null;
}): NexusSceneDocument {
  const lighting = input.plan?.lighting ?? "day";
  const spawn = input.plan?.spawnPoint ?? [0, 0.6, 1];
  const ground: NexusEntity = {
    id: "nexus-ground", name: "Ground", role: "ground", shape: "box",
    transform: { position: [0, -0.66, 0], rotation: [0, 0, 0], scale: [40, 1, 40] },
    material: { color: GROUND_COLOR }, physics: { body: "static" },
  };
  const entities = input.objects.map((o): NexusEntity => ({
    id: o.id, name: o.name, role: KIND_TO_ROLE[o.kind], shape: KIND_TO_SHAPE[o.kind],
    transform: { position: [...o.position], rotation: [...o.rotation], scale: [...o.scale] },
    material: { color: o.color }, physics: { body: "static" },
    ...(o.group ? { group: o.group } : {}),
    ...(o.behavior ? { behavior: o.behavior } : {}),
  }));
  return {
    schema: "nexus.scene", version: 1, title: input.title.trim() || "Nexus Game",
    environment: { lighting, skyColor: SKY[lighting] },
    spawn: [spawn[0], spawn[1], spawn[2]], entities: [ground, ...entities],
  };
}

const SHAPES: PrimitiveShape[] = ["box", "sphere", "cylinder", "cone", "torus", "plane"];
const isVec3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));

export function validateSceneDocument(value: unknown): string[] {
  if (!value || typeof value !== "object") return ["Scene document must be an object."];
  const d = value as Partial<NexusSceneDocument>;
  const errors: string[] = [];
  if (d.schema !== "nexus.scene") errors.push("Unknown scene schema.");
  if (d.version !== 1) errors.push("Unsupported scene version.");
  if (!d.title?.trim()) errors.push("Scene title is missing.");
  if (!isVec3(d.spawn)) errors.push("Spawn point must be three numbers.");
  if (!Array.isArray(d.entities) || !d.entities.length) {
    errors.push("Scene needs at least one entity.");
    return errors;
  }
  const seen = new Set<string>();
  d.entities.forEach((e, i) => {
    const at = "Entity " + (i + 1);
    if (!e || typeof e !== "object") { errors.push(at + " is not an object."); return; }
    if (!e.id || seen.has(e.id)) errors.push(at + " has a missing or duplicate id.");
    seen.add(e.id);
    if (!SHAPES.includes(e.shape)) errors.push(at + " has an unknown shape.");
    if (!isVec3(e.transform?.position) || !isVec3(e.transform?.rotation) || !isVec3(e.transform?.scale)) errors.push(at + " has an invalid transform.");
    if (!/^#[0-9a-fA-F]{6}$/.test(e.material?.color ?? "")) errors.push(at + " has an invalid color.");
    if (e.behavior !== undefined && !BEHAVIORS.includes(e.behavior)) errors.push(at + " has an unknown behavior.");
    if (e.behavior !== undefined && !e.group) errors.push(at + " has a behavior but no group.");
  });
  return errors;
}
