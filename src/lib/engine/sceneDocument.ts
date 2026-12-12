// Nexus Scene Document: the engine-neutral source of truth for a game scene.
//
// The Three.js editor and the Godot exporter both read this format. Neither
// engine owns it, so a project is never locked to one runtime.

import type { SceneObject, WorldPlan } from "../worldGeneration";

export type Vec3 = [number, number, number];
export type PrimitiveShape = "box" | "sphere" | "cylinder" | "cone" | "torus" | "plane";
export type EntityRole = "ground" | "road" | "building" | "vegetation" | "vehicle" | "prop";
export type BodyType = "static" | "none";

export type NexusEntity = {
  id: string;
  name: string;
  role: EntityRole;
  shape: PrimitiveShape;
  // Rotation is Euler XYZ in radians (the Three.js default). Scale is applied
  // to the shape's base geometry (see BASE_GEOMETRY).
  transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
  material: { color: string };
  physics: { body: BodyType };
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
// Exporters must use the same dimensions so the exported game matches the editor.
export const BASE_GEOMETRY = {
  box: { size: [1, 1, 1] as Vec3 },
  sphere: { radius: 0.65 },
  cylinder: { radius: 0.55, height: 1.2 },
  cone: { radius: 0.7, height: 1.4 },
  torus: { ringRadius: 0.55, tubeRadius: 0.18 },
  plane: { size: [1.5, 1.5] as [number, number] },
} as const;

const KIND_TO_SHAPE: Record<SceneObject["kind"], PrimitiveShape> = {
  building: "box",
  tree: "cone",
  road: "box",
  car: "box",
  cube: "box",
  sphere: "sphere",
  cylinder: "cylinder",
  cone: "cone",
  torus: "torus",
  plane: "plane",
};

const KIND_TO_ROLE: Record<SceneObject["kind"], EntityRole> = {
  building: "building",
  tree: "vegetation",
  road: "road",
  car: "vehicle",
  cube: "prop",
  sphere: "prop",
  cylinder: "prop",
  cone: "prop",
  torus: "prop",
  plane: "prop",
};

const SKY: Record<"day" | "sunset" | "night", string> = {
  day: "#7fb2e5",
  sunset: "#e59a6b",
  night: "#0f1626",
};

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
    id: "nexus-ground",
    name: "Ground",
    role: "ground",
    shape: "box",
    transform: { position: [0, -0.66, 0], rotation: [0, 0, 0], scale: [40, 1, 40] },
    material: { color: GROUND_COLOR },
    physics: { body: "static" },
  };
  const entities = input.objects.map((o): NexusEntity => ({
    id: o.id,
    name: o.name,
    role: KIND_TO_ROLE[o.kind],
    shape: KIND_TO_SHAPE[o.kind],
    transform: { position: [...o.position], rotation: [...o.rotation], scale: [...o.scale] },
    material: { color: o.color },
    physics: { body: "static" },
  }));
  return {
    schema: "nexus.scene",
    version: 1,
    title: input.title.trim() || "Nexus Game",
    environment: { lighting, skyColor: SKY[lighting] },
    spawn: [spawn[0], spawn[1], spawn[2]],
    entities: [ground, ...entities],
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
  });
  return errors;
}
