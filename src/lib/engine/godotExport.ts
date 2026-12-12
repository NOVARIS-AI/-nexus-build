// Godot 4 exporter: Nexus Scene Document -> a Godot project folder.
//
// Output opens in Godot 4.3+ and plays immediately: static world, a walkable
// player (WASD + Space) and a follow camera. Collision shapes are boxes sized
// to each entity's bounds; non-box shapes are approximated.

import { BASE_GEOMETRY, validateSceneDocument, type NexusEntity, type NexusSceneDocument, type Vec3 } from "./sceneDocument.ts";

type Mat3 = [number, number, number, number, number, number, number, number, number]; // row-major

const num = (n: number): string => {
  const v = Number(n.toFixed(5));
  return String(Object.is(v, -0) ? 0 : v);
};
const vec3 = (v: Vec3): string => "Vector3(" + v.map(num).join(", ") + ")";

function color(hex: string): string {
  const c = (i: number) => num(parseInt(hex.slice(i, i + 2), 16) / 255);
  return "Color(" + c(1) + ", " + c(3) + ", " + c(5) + ", 1)";
}

// Same matrix Three.js builds for Euler order "XYZ" (R = Rx * Ry * Rz).
export function eulerXYZ([x, y, z]: Vec3): Mat3 {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  return [c * e, -c * f, d, af + be * d, ae - bf * d, -b * c, bf - ae * d, be + af * d, a * c];
}

function transform(m: Mat3, origin: Vec3): string {
  return "Transform3D(" + [...m, ...origin].map(num).join(", ") + ")";
}
const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const diag = (s: Vec3): Mat3 => [s[0], 0, 0, 0, s[1], 0, 0, 0, s[2]];

function lookDown(from: Vec3): Mat3 {
  // Basis whose -Z axis points from `from` toward the origin (DirectionalLight3D).
  const len = Math.hypot(...from);
  const z: Vec3 = [from[0] / len, from[1] / len, from[2] / len];
  const xr: Vec3 = [z[2], 0, -z[0]]; // cross(up, z)
  const xl = Math.hypot(...xr);
  const x: Vec3 = [xr[0] / xl, 0, xr[2] / xl];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

class SceneWriter {
  private ext: string[] = [];
  private subs: string[] = [];
  private nodes: string[] = [];
  private ids = new Map<string, string>();
  private n = 0;

  extScript(path: string): string {
    const id = "1_" + (++this.n);
    this.ext.push('[ext_resource type="Script" path="' + path + '" id="' + id + '"]');
    return id;
  }
  sub(key: string, type: string, props: string[]): string {
    const hit = this.ids.get(key);
    if (hit) return hit;
    const id = type + "_" + (++this.n);
    this.subs.push('[sub_resource type="' + type + '" id="' + id + '"]\n' + props.join("\n"));
    this.ids.set(key, id);
    return id;
  }
  node(name: string, type: string, parent: string | null, props: string[] = []) {
    const head = parent === null ? '[node name="' + name + '" type="' + type + '"]' : '[node name="' + name + '" type="' + type + '" parent="' + parent + '"]';
    this.nodes.push([head, ...props].join("\n"));
  }
  toString(): string {
    const steps = this.ext.length + this.subs.length + 1;
    return ["[gd_scene load_steps=" + steps + " format=3]", ...this.ext, ...this.subs, ...this.nodes].join("\n\n") + "\n";
  }
}

const safeName = (raw: string, taken: Set<string>): string => {
  const base = raw.replace(/[.:@/"%\\]/g, "_").replace(/\s+/g, " ").trim().slice(0, 48) || "Entity";
  let name = base, i = 2;
  while (taken.has(name)) name = base + "_" + i++;
  taken.add(name);
  return name;
};

function collisionSize(e: NexusEntity): Vec3 {
  const [sx, sy, sz] = e.transform.scale;
  switch (e.shape) {
    case "box": return [sx, sy, sz];
    case "sphere": return [1.3 * sx, 1.3 * sy, 1.3 * sz];
    case "cylinder": return [1.1 * sx, 1.2 * sy, 1.1 * sz];
    case "cone": return [1.4 * sx, 1.4 * sy, 1.4 * sz];
    case "torus": return [1.46 * sx, 1.46 * sy, 0.36 * sz];
    case "plane": return [1.5 * sx, 1.5 * sy, 0.02];
  }
}

function addEntity(w: SceneWriter, e: NexusEntity, name: string) {
  const [sx, sy, sz] = e.transform.scale;
  const rot = eulerXYZ(e.transform.rotation);
  const material = w.sub("mat:" + e.material.color + (e.shape === "plane" ? ":2s" : ""), "StandardMaterial3D", [
    "albedo_color = " + color(e.material.color),
    "roughness = 0.8",
    ...(e.shape === "plane" ? ["cull_mode = 2"] : []),
  ]);

  let mesh: string;
  let meshTransform: string | null = null;
  switch (e.shape) {
    case "box":
      mesh = w.sub("box:" + [sx, sy, sz].join(","), "BoxMesh", ["size = " + vec3([sx, sy, sz])]);
      break;
    case "sphere": {
      const r = BASE_GEOMETRY.sphere.radius;
      mesh = w.sub("sphere", "SphereMesh", ["radius = " + num(r), "height = " + num(r * 2)]);
      meshTransform = transform(diag([sx, sy, sz]), [0, 0, 0]);
      break;
    }
    case "cylinder": {
      const g = BASE_GEOMETRY.cylinder;
      mesh = w.sub("cyl", "CylinderMesh", ["top_radius = " + num(g.radius), "bottom_radius = " + num(g.radius), "height = " + num(g.height)]);
      meshTransform = transform(diag([sx, sy, sz]), [0, 0, 0]);
      break;
    }
    case "cone": {
      const g = BASE_GEOMETRY.cone;
      mesh = w.sub("cone", "CylinderMesh", ["top_radius = 0.0", "bottom_radius = " + num(g.radius), "height = " + num(g.height)]);
      meshTransform = transform(diag([sx, sy, sz]), [0, 0, 0]);
      break;
    }
    case "torus": {
      const g = BASE_GEOMETRY.torus;
      mesh = w.sub("torus", "TorusMesh", ["inner_radius = " + num(g.ringRadius - g.tubeRadius), "outer_radius = " + num(g.ringRadius + g.tubeRadius)]);
      // Godot tori lie flat (axis Y); Three.js tori face +Z. Rotate 90 degrees about X, then scale.
      meshTransform = transform([sx, 0, 0, 0, 0, -sy, 0, sz, 0], [0, 0, 0]);
      break;
    }
    case "plane": {
      const [pw, ph] = BASE_GEOMETRY.plane.size;
      mesh = w.sub("quad", "QuadMesh", ["size = Vector2(" + num(pw) + ", " + num(ph) + ")"]);
      meshTransform = transform(diag([sx, sy, sz]), [0, 0, 0]);
      break;
    }
  }
  const meshProps = ["mesh = SubResource(\"" + mesh + "\")", "surface_material_override/0 = SubResource(\"" + material + "\")"];
  if (meshTransform) meshProps.unshift("transform = " + meshTransform);

  const pose = "transform = " + transform(rot, e.transform.position);
  if (e.physics.body === "none") {
    w.node(name, "MeshInstance3D", ".", [pose, ...meshProps]);
    return;
  }
  w.node(name, "StaticBody3D", ".", [pose]);
  w.node("Mesh", "MeshInstance3D", name, meshProps);
  const size = collisionSize(e);
  const shape = w.sub("shape:" + size.map(num).join(","), "BoxShape3D", ["size = " + vec3(size)]);
  w.node("Collision", "CollisionShape3D", name, ["shape = SubResource(\"" + shape + "\")"]);
}

const PLAYER_SCRIPT = `extends CharacterBody3D
# Generated by Nexus Build. Edit freely: this file is yours once exported.

const SPEED := 6.0
const JUMP_VELOCITY := 6.5

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta
	elif Input.is_physical_key_pressed(KEY_SPACE):
		velocity.y = JUMP_VELOCITY

	var dir := Vector3.ZERO
	if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
		dir.z -= 1.0
	if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
		dir.z += 1.0
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
		dir.x -= 1.0
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
		dir.x += 1.0
	dir = dir.normalized()

	velocity.x = dir.x * SPEED
	velocity.z = dir.z * SPEED
	move_and_slide()
`;

const AMBIENT = { day: "#b9d7ff", sunset: "#f1a77c", night: "#526d9a" } as const;
const SUN = { day: ["#ffd5a1", 1.2, 0.7], sunset: ["#ff9b62", 1.0, 0.6], night: ["#8aa8df", 0.25, 0.35] } as const;

export function buildGodotScene(doc: NexusSceneDocument): string {
  const w = new SceneWriter();
  const script = w.extScript("res://player.gd");
  w.node("Main", "Node3D", null);

  const light = SUN[doc.environment.lighting];
  const env = w.sub("env", "Environment", [
    "background_mode = 1",
    "background_color = " + color(doc.environment.skyColor),
    "ambient_light_source = 2",
    "ambient_light_color = " + color(AMBIENT[doc.environment.lighting]),
    "ambient_light_energy = " + num(light[2]),
  ]);
  w.node("WorldEnvironment", "WorldEnvironment", ".", ["environment = SubResource(\"" + env + "\")"]);
  w.node("Sun", "DirectionalLight3D", ".", [
    "transform = " + transform(lookDown([7, 12, 5]), [0, 12, 0]),
    "light_color = " + color(light[0]),
    "light_energy = " + num(light[1]),
    "shadow_enabled = true",
  ]);

  const taken = new Set<string>(["WorldEnvironment", "Sun", "Player", "Main"]);
  for (const e of doc.entities) addEntity(w, e, safeName(e.name, taken));

  const capsuleShape = w.sub("player-shape", "CapsuleShape3D", ["radius = 0.4", "height = 1.8"]);
  const capsuleMesh = w.sub("player-mesh", "CapsuleMesh", ["radius = 0.4", "height = 1.8"]);
  const playerMat = w.sub("mat:player", "StandardMaterial3D", ["albedo_color = " + color("#47d7c5")]);
  const spawn: Vec3 = [doc.spawn[0], doc.spawn[1] + 1, doc.spawn[2]];
  w.node("Player", "CharacterBody3D", ".", ["transform = " + transform(IDENTITY, spawn), "script = ExtResource(\"" + script + "\")"]);
  w.node("Collision", "CollisionShape3D", "Player", ["shape = SubResource(\"" + capsuleShape + "\")"]);
  w.node("Body", "MeshInstance3D", "Player", ["mesh = SubResource(\"" + capsuleMesh + "\")", "surface_material_override/0 = SubResource(\"" + playerMat + "\")"]);
  const pitch = -0.35;
  const cam: Mat3 = [1, 0, 0, 0, Math.cos(pitch), -Math.sin(pitch), 0, Math.sin(pitch), Math.cos(pitch)];
  w.node("Camera3D", "Camera3D", "Player", ["transform = " + transform(cam, [0, 3.2, 6]), "current = true"]);
  return w.toString();
}

const escapeCfg = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");

export function exportGodotProject(doc: NexusSceneDocument): Record<string, string> {
  const problems = validateSceneDocument(doc);
  if (problems.length) throw new Error("Cannot export: " + problems.join(" "));
  const title = escapeCfg(doc.title);
  return {
    "project.godot": [
      "; Engine configuration file. Generated by Nexus Build.",
      "config_version=5",
      "",
      "[application]",
      'config/name="' + title + '"',
      'run/main_scene="res://main.tscn"',
      'config/features=PackedStringArray("4.3", "GL Compatibility")',
      "",
      "[rendering]",
      'renderer/rendering_method="gl_compatibility"',
      'renderer/rendering_method.mobile="gl_compatibility"',
      "",
    ].join("\n"),
    "main.tscn": buildGodotScene(doc),
    "player.gd": PLAYER_SCRIPT,
    "nexus-scene.json": JSON.stringify(doc, null, 2) + "\n",
    ".gitignore": ".godot/\n*.translation\n",
    "README.md": [
      "# " + doc.title,
      "",
      "Exported from Nexus Build as a Godot 4.3+ project.",
      "",
      "1. Open Godot 4.3 or newer, choose Import, and select `project.godot`.",
      "2. Press F5 to play. Move with WASD or the arrow keys, jump with Space.",
      "3. To publish to the web or mobile, use Project > Export in Godot.",
      "",
      "`nexus-scene.json` is the engine-neutral scene this project was built from.",
      "Collision shapes are boxes sized to each object; round shapes are approximated.",
      "",
    ].join("\n"),
  };
}
