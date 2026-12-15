// Godot 4 exporter: Nexus Scene Document -> a Godot project folder.
//
// Output opens in Godot 4.3+ and plays immediately: static world, a walkable
// player (WASD + Space), a follow camera, and the behaviours from the store
// (wandering NPCs, collectibles, a goal) with a small HUD. Collision shapes are
// boxes sized to each entity's bounds; non-box shapes are approximated.

import { BASE_GEOMETRY, collectGroups, collisionBox, validateSceneDocument, type GroupInfo, type NexusEntity, type NexusSceneDocument, type Vec3 } from "./sceneDocument.ts";
import { eulerXYZ, mul3, type Mat3 } from "./math.ts";

export { eulerXYZ };

const num = (n: number): string => {
  const v = Number(n.toFixed(5));
  return String(Object.is(v, -0) ? 0 : v);
};
const vec3 = (v: Vec3): string => "Vector3(" + v.map(num).join(", ") + ")";

function color(hex: string): string {
  const c = (i: number) => num(parseInt(hex.slice(i, i + 2), 16) / 255);
  return "Color(" + c(1) + ", " + c(3) + ", " + c(5) + ", 1)";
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
  node(name: string, type: string, parent: string | null, props: string[] = [], groups: string[] = []) {
    const g = groups.length ? " groups=[" + groups.map((x) => '"' + x + '"').join(", ") + "]" : "";
    const head = parent === null ? '[node name="' + name + '" type="' + type + '"]' : '[node name="' + name + '" type="' + type + '" parent="' + parent + '"' + g + "]";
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

// Mesh resource + the linear part of the mesh node's transform for an entity.
function meshFor(w: SceneWriter, e: NexusEntity): { mesh: string; material: string; linear: Mat3 | null } {
  const [sx, sy, sz] = e.transform.scale;
  const material = w.sub("mat:" + e.material.color + (e.shape === "plane" ? ":2s" : ""), "StandardMaterial3D", [
    "albedo_color = " + color(e.material.color),
    "roughness = 0.8",
    ...(e.shape === "plane" ? ["cull_mode = 2"] : []),
  ]);
  switch (e.shape) {
    case "box":
      // Box size is baked into the mesh so the body never needs a non-uniform scale.
      return { mesh: w.sub("box:" + [sx, sy, sz].join(","), "BoxMesh", ["size = " + vec3([sx, sy, sz])]), material, linear: null };
    case "sphere": {
      const r = BASE_GEOMETRY.sphere.radius;
      return { mesh: w.sub("sphere", "SphereMesh", ["radius = " + num(r), "height = " + num(r * 2)]), material, linear: diag([sx, sy, sz]) };
    }
    case "cylinder": {
      const g = BASE_GEOMETRY.cylinder;
      return { mesh: w.sub("cyl", "CylinderMesh", ["top_radius = " + num(g.radius), "bottom_radius = " + num(g.radius), "height = " + num(g.height)]), material, linear: diag([sx, sy, sz]) };
    }
    case "cone": {
      const g = BASE_GEOMETRY.cone;
      return { mesh: w.sub("cone", "CylinderMesh", ["top_radius = 0.0", "bottom_radius = " + num(g.radius), "height = " + num(g.height)]), material, linear: diag([sx, sy, sz]) };
    }
    case "torus": {
      const g = BASE_GEOMETRY.torus;
      // Godot tori lie flat (axis Y); Three.js tori face +Z. Rotate 90 degrees about X, then scale.
      return {
        mesh: w.sub("torus", "TorusMesh", ["inner_radius = " + num(g.ringRadius - g.tubeRadius), "outer_radius = " + num(g.ringRadius + g.tubeRadius)]),
        material, linear: [sx, 0, 0, 0, 0, -sy, 0, sz, 0],
      };
    }
    case "plane": {
      const [pw, ph] = BASE_GEOMETRY.plane.size;
      return { mesh: w.sub("quad", "QuadMesh", ["size = Vector2(" + num(pw) + ", " + num(ph) + ")"]), material, linear: diag([sx, sy, sz]) };
    }
  }
}

const meshProps = (m: { mesh: string; material: string }) => ['mesh = SubResource("' + m.mesh + '")', 'surface_material_override/0 = SubResource("' + m.material + '")'];

// Solid, collidable entity (static body + mesh + box collision).
function addSolid(w: SceneWriter, e: NexusEntity, name: string) {
  const m = meshFor(w, e);
  w.node(name, "StaticBody3D", ".", ["transform = " + transform(eulerXYZ(e.transform.rotation), e.transform.position)]);
  w.node("Mesh", "MeshInstance3D", name, [...(m.linear ? ["transform = " + transform(m.linear, [0, 0, 0])] : []), ...meshProps(m)]);
  const size = collisionBox(e);
  const shape = w.sub("shape:" + size.map(num).join(","), "BoxShape3D", ["size = " + vec3(size)]);
  w.node("Collision", "CollisionShape3D", name, ['shape = SubResource("' + shape + '")']);
}

// Visual-only entity placed relative to `origin` under `parent`.
function addVisual(w: SceneWriter, e: NexusEntity, name: string, parent: string, origin: Vec3) {
  const m = meshFor(w, e);
  const rot = eulerXYZ(e.transform.rotation);
  const p = e.transform.position;
  w.node(name, "MeshInstance3D", parent, ["transform = " + transform(m.linear ? mul3(rot, m.linear) : rot, [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]]), ...meshProps(m)]);
}

const SCRIPTS: Record<string, string> = {
  "player.gd": `extends CharacterBody3D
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
`,
  "wander.gd": `extends Node3D
# Strolls around its starting spot. Generated by Nexus Build.

const SPEED := 1.2
const RADIUS := 4.0

var home: Vector3
var target: Vector3
var wait := 0.0

func _ready() -> void:
	home = position
	target = position
	randomize()

func _process(delta: float) -> void:
	if wait > 0.0:
		wait -= delta
		return
	var to_target := target - position
	to_target.y = 0.0
	if to_target.length() < 0.1:
		wait = randf_range(0.5, 2.5)
		var angle := randf() * TAU
		target = home + Vector3(cos(angle), 0.0, sin(angle)) * randf_range(0.5, RADIUS)
		return
	var step := to_target.normalized() * SPEED * delta
	position += step
	rotation.y = atan2(step.x, step.z)
`,
  "collectible.gd": `extends Area3D
# Picked up when the player touches it. Generated by Nexus Build.

func _ready() -> void:
	body_entered.connect(_on_body_entered)

func _on_body_entered(body: Node3D) -> void:
	if body.name == "Player":
		queue_free()
`,
  "goal.gd": `extends Area3D
# Win by touching this once every collectible is picked up. Generated by Nexus Build.

func _ready() -> void:
	body_entered.connect(_on_body_entered)

func _on_body_entered(body: Node3D) -> void:
	if body.name != "Player":
		return
	var left := get_tree().get_nodes_in_group("collectible").size()
	if left == 0:
		get_tree().call_group("hud", "show_message", "You win!", 99999.0)
	else:
		get_tree().call_group("hud", "show_message", "Collect everything first (%d left)" % left, 3.0)
`,
  "hud.gd": `extends Label
# Collected counter and messages. Generated by Nexus Build.

var total := -1
var message := ""
var message_time := 0.0

func _ready() -> void:
	add_to_group("hud")

func show_message(text_value: String, seconds: float = 3.0) -> void:
	message = text_value
	message_time = seconds

func _process(delta: float) -> void:
	var left := get_tree().get_nodes_in_group("collectible").size()
	if total < 0:
		total = left
	var line := ""
	if total > 0:
		line = "Collected %d / %d" % [total - left, total]
	if message_time > 0.0:
		message_time -= delta
		line += "\\n" + message
	text = line
`,
};

const AMBIENT = { day: "#b9d7ff", sunset: "#f1a77c", night: "#526d9a" } as const;
const SUN = { day: ["#ffd5a1", 1.2, 0.7], sunset: ["#ff9b62", 1.0, 0.6], night: ["#8aa8df", 0.25, 0.35] } as const;

function plan(doc: NexusSceneDocument): { groups: GroupInfo[]; loose: NexusEntity[]; behaviored: GroupInfo[] } {
  const groups = collectGroups(doc.entities);
  const behaviored = groups.filter((g) => g.behavior);
  const grouped = new Set(behaviored.flatMap((g) => g.members.map((m) => m.id)));
  return { groups, behaviored, loose: doc.entities.filter((e) => !grouped.has(e.id)) };
}

export function usedScripts(doc: NexusSceneDocument): string[] {
  const { behaviored } = plan(doc);
  const used = new Set(["player.gd"]);
  for (const g of behaviored) {
    if (g.behavior === "wander") used.add("wander.gd");
    else { used.add(g.behavior === "goal" ? "goal.gd" : "collectible.gd"); used.add("hud.gd"); }
  }
  return [...used];
}

export function buildGodotScene(doc: NexusSceneDocument): string {
  const w = new SceneWriter();
  const used = usedScripts(doc);
  const script: Record<string, string> = {};
  for (const s of used) script[s] = w.extScript("res://" + s);
  const { behaviored, loose } = plan(doc);
  w.node("Main", "Node3D", null);

  const light = SUN[doc.environment.lighting];
  const env = w.sub("env", "Environment", [
    "background_mode = 1",
    "background_color = " + color(doc.environment.skyColor),
    "ambient_light_source = 2",
    "ambient_light_color = " + color(AMBIENT[doc.environment.lighting]),
    "ambient_light_energy = " + num(light[2]),
  ]);
  w.node("WorldEnvironment", "WorldEnvironment", ".", ['environment = SubResource("' + env + '")']);
  w.node("Sun", "DirectionalLight3D", ".", [
    "transform = " + transform(lookDown([7, 12, 5]), [0, 12, 0]),
    "light_color = " + color(light[0]),
    "light_energy = " + num(light[1]),
    "shadow_enabled = true",
  ]);

  const taken = new Set<string>(["WorldEnvironment", "Sun", "Player", "Main", "HUD"]);
  for (const e of loose) addSolid(w, e, safeName(e.name, taken));

  for (const g of behaviored) {
    const groupName = safeName(g.members[0].name.replace(/\s+\d+$/, "") || "Group", taken);
    const inner = new Set<string>();
    if (g.behavior === "wander") {
      w.node(groupName, "Node3D", ".", ["transform = " + transform(IDENTITY, g.anchor), 'script = ExtResource("' + script["wander.gd"] + '")']);
    } else {
      const kind = g.behavior === "goal" ? "goal" : "collectible";
      w.node(groupName, "Area3D", ".", ["transform = " + transform(IDENTITY, g.anchor), 'script = ExtResource("' + script[kind + ".gd"] + '")'], kind === "collectible" ? ["collectible"] : ["goal"]);
      const b = g.bounds;
      const size: Vec3 = [b.max[0] - b.min[0] + 0.6, b.max[1] - b.min[1] + 0.6, b.max[2] - b.min[2] + 0.6];
      const center: Vec3 = [(b.min[0] + b.max[0]) / 2 - g.anchor[0], (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2 - g.anchor[2]];
      const shape = w.sub("trigger:" + size.map(num).join(","), "BoxShape3D", ["size = " + vec3(size)]);
      w.node("Trigger", "CollisionShape3D", groupName, ["transform = " + transform(IDENTITY, center), 'shape = SubResource("' + shape + '")']);
      inner.add("Trigger");
    }
    for (const e of g.members) addVisual(w, e, safeName(e.name, inner), groupName, g.anchor);
  }

  const capsuleShape = w.sub("player-shape", "CapsuleShape3D", ["radius = 0.4", "height = 1.8"]);
  const capsuleMesh = w.sub("player-mesh", "CapsuleMesh", ["radius = 0.4", "height = 1.8"]);
  const playerMat = w.sub("mat:player", "StandardMaterial3D", ["albedo_color = " + color("#47d7c5")]);
  const spawn: Vec3 = [doc.spawn[0], doc.spawn[1] + 1, doc.spawn[2]];
  w.node("Player", "CharacterBody3D", ".", ["transform = " + transform(IDENTITY, spawn), 'script = ExtResource("' + script["player.gd"] + '")']);
  w.node("Collision", "CollisionShape3D", "Player", ['shape = SubResource("' + capsuleShape + '")']);
  w.node("Body", "MeshInstance3D", "Player", ['mesh = SubResource("' + capsuleMesh + '")', 'surface_material_override/0 = SubResource("' + playerMat + '")']);
  const pitch = -0.35;
  const cam: Mat3 = [1, 0, 0, 0, Math.cos(pitch), -Math.sin(pitch), 0, Math.sin(pitch), Math.cos(pitch)];
  w.node("Camera3D", "Camera3D", "Player", ["transform = " + transform(cam, [0, 3.2, 6]), "current = true"]);

  if (script["hud.gd"]) {
    w.node("HUD", "CanvasLayer", ".");
    w.node("Label", "Label", "HUD", ["offset_left = 16.0", "offset_top = 12.0", "theme_override_font_sizes/font_size = 28", 'script = ExtResource("' + script["hud.gd"] + '")']);
  }
  return w.toString();
}

const escapeCfg = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");

export function exportGodotProject(doc: NexusSceneDocument): Record<string, string> {
  const problems = validateSceneDocument(doc);
  if (problems.length) throw new Error("Cannot export: " + problems.join(" "));
  const title = escapeCfg(doc.title);
  const scripts: Record<string, string> = {};
  for (const s of usedScripts(doc)) scripts[s] = SCRIPTS[s];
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
    ...scripts,
    "nexus-scene.json": JSON.stringify(doc, null, 2) + "\n",
    ".gitignore": ".godot/\n*.translation\n",
    "README.md": [
      "# " + doc.title,
      "",
      "Exported from Nexus Build as a Godot 4.3+ project.",
      "",
      "1. Open Godot 4.3 or newer, choose Import, and select `project.godot`.",
      "2. Press F5 to play. Move with WASD or the arrows, jump with Space.",
      "3. To publish to the web or mobile, use Project > Export in Godot.",
      "",
      "`nexus-scene.json` is the engine-neutral scene this project was built from.",
      "Collision shapes are boxes sized to each object; round shapes are approximated.",
      "Wandering characters are visual only (they do not block the player).",
      "",
    ].join("\n"),
  };
}
