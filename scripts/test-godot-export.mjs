// Structural checks for the Godot exporter. Run: npm run test:export
// Needs Node 22.6+ (uses --experimental-strip-types via the npm script).
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { fromEditorScene, validateSceneDocument } from "../src/lib/engine/sceneDocument.ts";
import { exportGodotProject, eulerXYZ } from "../src/lib/engine/godotExport.ts";
import { createZip, crc32 } from "../src/lib/engine/zip.ts";
import { createFallbackWorld } from "../src/lib/worldGeneration.ts";

const world = createFallbackWorld("A busy Lagos street", "city", "standard");
const doc = fromEditorScene({ title: "Lagos: \"Test\" Street", objects: world.objects, plan: world });
assert.deepEqual(validateSceneDocument(doc), []);

const files = exportGodotProject(doc);
for (const name of ["project.godot", "main.tscn", "player.gd", "nexus-scene.json", "README.md"]) assert.ok(files[name], name + " missing");

// --- project.godot: title is escaped, main scene is set
assert.match(files["project.godot"], /config\/name="Lagos: \\"Test\\" Street"/);
assert.match(files["project.godot"], /run\/main_scene="res:\/\/main\.tscn"/);

// --- main.tscn structure
const tscn = files["main.tscn"];
const steps = Number(/load_steps=(\d+)/.exec(tscn)[1]);
const extIds = [...tscn.matchAll(/\[ext_resource [^\]]*id="([^"]+)"/g)].map((m) => m[1]);
const subIds = [...tscn.matchAll(/\[sub_resource type="\w+" id="([^"]+)"/g)].map((m) => m[1]);
assert.equal(steps, extIds.length + subIds.length + 1, "load_steps must equal resources + 1");
assert.equal(new Set(subIds).size, subIds.length, "sub_resource ids must be unique");
for (const [, id] of tscn.matchAll(/SubResource\("([^"]+)"\)/g)) assert.ok(subIds.includes(id), "dangling SubResource " + id);
for (const [, id] of tscn.matchAll(/ExtResource\("([^"]+)"\)/g)) assert.ok(extIds.includes(id), "dangling ExtResource " + id);

// every node's parent must exist, and names must be unique among siblings
const nodes = [...tscn.matchAll(/\[node name="([^"]+)" type="(\w+)"(?: parent="([^"]+)")?\]/g)].map((m) => ({ name: m[1], type: m[2], parent: m[3] }));
assert.equal(nodes.filter((n) => n.parent === undefined).length, 1, "exactly one root node");
const paths = new Set(["."]);
const siblings = new Set();
for (const n of nodes.slice(1)) {
  assert.ok(paths.has(n.parent), "parent not found for " + n.name + " -> " + n.parent);
  const key = n.parent + "/" + n.name;
  assert.ok(!siblings.has(key), "duplicate sibling " + key);
  siblings.add(key);
  paths.add(n.parent === "." ? n.name : n.parent + "/" + n.name);
}
assert.ok(nodes.some((n) => n.type === "CharacterBody3D" && n.name === "Player"), "player missing");
assert.ok(nodes.some((n) => n.type === "Camera3D"), "camera missing");
assert.equal(nodes.filter((n) => n.type === "StaticBody3D").length, doc.entities.length, "one static body per entity");
assert.equal(nodes.filter((n) => n.type === "CollisionShape3D").length, doc.entities.length + 1, "collision per entity plus player");
assert.ok(!/NaN|Infinity|undefined/.test(tscn), "bad number in scene");

// --- rotation matrix matches Three.js Euler XYZ for a known case (90 degrees about Y)
const r = eulerXYZ([0, Math.PI / 2, 0]).map((v) => Math.round(v * 1e6) / 1e6 + 0);
assert.deepEqual(r, [0, 0, 1, 0, 1, 0, -1, 0, 0]);

// --- awkward names and every shape survive export
const odd = fromEditorScene({
  title: "Shapes",
  objects: ["box", "sphere", "cylinder", "cone", "torus", "plane"].map((shape, i) => ({
    id: "s" + i, name: 'Same "name".x/y', kind: { box: "cube", sphere: "sphere", cylinder: "cylinder", cone: "cone", torus: "torus", plane: "plane" }[shape],
    position: [i, 1, 0], rotation: [0.1, 0.2, 0.3], scale: [1, 2, 3], color: "#336699",
  })),
});
const oddScene = exportGodotProject(odd)["main.tscn"];
for (const t of ["BoxMesh", "SphereMesh", "CylinderMesh", "TorusMesh", "QuadMesh"]) assert.ok(oddScene.includes(t), t + " missing");
assert.ok(!/name="[^"]*[.:@/%][^"]*"/.test(oddScene.replace(/parent="[^"]*"/g, "")), "unsafe characters in node names");

// --- invalid documents are rejected
assert.throws(() => exportGodotProject({ ...doc, entities: [] }), /Cannot export/);

// --- zip: known CRC32 and a file that real tools can read back
assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
const dir = process.env.EXPORT_TEST_OUT;
if (dir) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + "/nexus-godot-export.zip", createZip(files));
}
console.log("godot export checks passed: " + doc.entities.length + " entities, " + nodes.length + " nodes, " + subIds.length + " resources");
