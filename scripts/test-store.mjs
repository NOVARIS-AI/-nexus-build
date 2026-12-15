// Checks for the store, the AI composer, the in-app game rules and the Godot
// export of behaviours. Run: npm run test:store
import assert from "node:assert/strict";
import { starterLibrary, searchStore, categoryCounts } from "../src/lib/store/library.ts";
import { buildScene, deriveItem, planLocally, validateComposePlan, sanitizeParts, MAX_SCENE_PARTS } from "../src/lib/store/compose.ts";
import { STORE_CATEGORIES, MAX_PARTS } from "../src/lib/store/types.ts";
import { fromEditorScene, validateSceneDocument, collectGroups } from "../src/lib/engine/sceneDocument.ts";
import { exportGodotProject, buildGodotScene } from "../src/lib/engine/godotExport.ts";
import { createSim } from "../src/lib/play/sim.ts";

const lib = starterLibrary();

// ---- the library itself
assert.ok(lib.length >= 300, "library should have hundreds of items, has " + lib.length);
assert.equal(new Set(lib.map((i) => i.id)).size, lib.length, "ids must be unique");
const counts = categoryCounts(lib);
for (const c of STORE_CATEGORIES) assert.ok(counts[c.id] >= 5, c.id + " category is too thin");
for (const item of lib) {
  assert.ok(item.parts.length >= 1 && item.parts.length <= MAX_PARTS, item.name + " part count");
  for (const p of item.parts) {
    assert.match(p.color, /^#[0-9a-f]{6}$/, item.name + " colour");
    for (const n of [...p.position, ...p.scale, ...p.rotation]) assert.ok(Number.isFinite(n), item.name + " has a bad number");
    assert.ok(p.scale.every((n) => n > 0), item.name + " has a non-positive scale");
  }
  assert.ok(deriveItem(item, { tint: "#123456" }).parts.some((p) => p.color === "#123456"), item.name + " cannot be tinted");
  assert.ok(item.size.h > 0 && item.footprint > 0, item.name + " has no size");
}

// ---- search finds what people would type
const first = (q) => searchStore(lib, q, { limit: 1 })[0]?.name;
assert.equal(first("danfo bus"), "Danfo Bus");
assert.equal(first("coin"), "Gold Coin");
assert.match(first("wizard"), /^Wizard/);
assert.match(first("market stall"), /Market Stall/);
assert.equal(searchStore(lib, "zzqxj").length, 0);
assert.ok(searchStore(lib, "", { category: "animal" }).every((i) => i.category === "animal"));

// ---- editing an item
const sedan = lib.find((i) => i.name === "Blue Sedan");
const red = deriveItem(sedan, { tint: "#ff0000", scale: 2, rename: "Big Red Sedan" });
assert.equal(red.name, "Big Red Sedan");
assert.equal(red.derivedFrom, sedan.id);
assert.ok(red.size.w > sedan.size.w * 1.9, "scaling should enlarge the item");
assert.ok(red.parts.filter((p) => p.tint).every((p) => p.color === "#ff0000"));
assert.ok(red.parts.some((p) => p.color !== "#ff0000"), "wheels and glass must keep their colours");
assert.notEqual(red.id, sedan.id);

// ---- untrusted AI output is clamped or rejected
const dirty = sanitizeParts([{ shape: "box", position: [999, -999, 0], scale: [0, 99, "x"], color: "red" }, { shape: "teapot" }, null, ...Array(100).fill({ shape: "box" })]);
assert.ok(dirty.length <= MAX_PARTS && dirty.every((p) => p.position[0] <= 8 && p.position[1] >= -1 && p.scale[0] >= 0.05 && /^#[0-9a-f]{6}$/.test(p.color)));
assert.equal(validateComposePlan("nonsense", lib).plan, null);
assert.equal(validateComposePlan({ placements: [{ itemId: "not-real", count: 3 }] }, lib).plan, null);
const okPlan = validateComposePlan({ title: "T", lighting: "night", placements: [{ itemId: sedan.id, count: 9999, zone: "nowhere", edit: { tint: "#00ff00", scale: 50 } }], creates: [{ name: "Tiny Rocket", category: "weapon", count: 2, parts: [{ shape: "cylinder", position: [0, 1, 0], scale: [0.3, 2, 0.3], color: "#cccccc" }, { shape: "cone", position: [0, 2.2, 0], scale: [0.3, 0.6, 0.3], color: "#ff3333" }] }] }, lib);
assert.equal(okPlan.plan.placements[0].count, 30);
assert.equal(okPlan.plan.placements[0].zone, "scatter");
assert.equal(okPlan.plan.placements[0].edit.scale, 3);
assert.equal(okPlan.plan.creates.length, 1);

// ---- composing scenes from descriptions
const descriptions = [
  "A busy Lagos street with danfo buses, market stalls and traders at night",
  "a fantasy castle with 3 red dragons and a giant wizard",
  "forest camp, collect gems and reach the flag",
  "something totally unrelated xyzzy",
];
for (const d of descriptions) {
  const { plan } = planLocally(d, lib);
  const r = buildScene(plan, lib);
  assert.ok(r.objects.length > 20 && r.objects.length <= MAX_SCENE_PARTS, d + ": object count " + r.objects.length);
  assert.ok(r.objects.every((o) => Math.abs(o.position[0]) < 25 && Math.abs(o.position[2]) < 25), d + ": object out of the world");
  assert.equal(new Set(r.objects.map((o) => o.id)).size, r.objects.length, d + ": duplicate object ids");
  const doc = fromEditorScene({ title: r.title, objects: r.objects, plan: r.plan });
  assert.deepEqual(validateSceneDocument(doc), [], d + ": scene document invalid");
  const files = exportGodotProject(doc);
  assert.ok(files["main.tscn"].length > 1000);
}
const lagos = buildScene(planLocally(descriptions[0], lib).plan, lib);
assert.ok(lagos.used.some((u) => u.item.name === "Danfo Bus" && u.count === 2), "danfo buses should fit on the road");
assert.equal(planLocally(descriptions[0], lib).plan.lighting, "night");
const dragons = buildScene(planLocally(descriptions[1], lib).plan, lib);
assert.equal(dragons.used.find((u) => u.item.name === "Red Dragon").count, 3, "'3 red dragons' should place three");
assert.ok(dragons.used.some((u) => u.edited && /Wizard/.test(u.item.name)), "'giant wizard' should be an edited, scaled wizard");
// same description, same scene
assert.deepEqual(buildScene(planLocally(descriptions[2], lib).plan, lib).objects, buildScene(planLocally(descriptions[2], lib).plan, lib).objects);

// ---- AI-created items join the scene
const withNew = buildScene({ title: "Rocket test", lighting: "day", placements: [], creates: okPlan.plan.creates }, lib);
assert.equal(withNew.created.length, 1);
assert.equal(withNew.created[0].source, "ai");
assert.ok(withNew.objects.length >= 4);

// ---- groups and behaviours survive into the scene document
const forest = buildScene(planLocally(descriptions[2], lib).plan, lib);
const doc = fromEditorScene({ title: forest.title, objects: forest.objects, plan: forest.plan });
const groups = collectGroups(doc.entities);
assert.ok(groups.some((g) => g.behavior === "wander"), "deer should wander");
assert.ok(groups.filter((g) => g.behavior === "collectible").length >= 4, "gems should be collectible");
assert.ok(groups.some((g) => g.behavior === "goal"), "flag should be a goal");
assert.ok(groups.every((g) => g.anchor.every(Number.isFinite)));

// ---- Godot export of behaviours
const files = exportGodotProject(doc);
for (const f of ["wander.gd", "collectible.gd", "goal.gd", "hud.gd", "player.gd"]) assert.ok(files[f], f + " missing from export");
const tscn = files["main.tscn"];
assert.match(tscn, /type="Area3D"[^\]]*groups=\["collectible"\]/);
assert.match(tscn, /type="Area3D"[^\]]*groups=\["goal"\]/);
assert.match(tscn, /name="HUD" type="CanvasLayer"/);
const steps = Number(/load_steps=(\d+)/.exec(tscn)[1]);
const extIds = [...tscn.matchAll(/\[ext_resource [^\]]*id="([^"]+)"/g)].map((m) => m[1]);
const subIds = [...tscn.matchAll(/\[sub_resource type="\w+" id="([^"]+)"/g)].map((m) => m[1]);
assert.equal(steps, extIds.length + subIds.length + 1);
for (const [, id] of tscn.matchAll(/SubResource\("([^"]+)"\)/g)) assert.ok(subIds.includes(id), "dangling SubResource " + id);
for (const [, id] of tscn.matchAll(/ExtResource\("([^"]+)"\)/g)) assert.ok(extIds.includes(id), "dangling ExtResource " + id);
const nodes = [...tscn.matchAll(/\[node name="([^"]+)" type="(\w+)"(?: parent="([^"]+)")?/g)].map((m) => ({ name: m[1], type: m[2], parent: m[3] }));
const paths = new Set(["."]);
const seen = new Set();
for (const n of nodes.slice(1)) {
  assert.ok(paths.has(n.parent), "missing parent " + n.parent + " for " + n.name);
  const key = n.parent + "/" + n.name;
  assert.ok(!seen.has(key), "duplicate sibling " + key);
  seen.add(key);
  paths.add(n.parent === "." ? n.name : n.parent + "/" + n.name);
}
assert.ok(!/NaN|Infinity|undefined/.test(tscn));
// A scene without behaviours exports without gameplay scripts or a HUD.
const plain = exportGodotProject(fromEditorScene({ title: "Plain", objects: [{ id: "a", name: "A", kind: "cube", position: [0, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#336699" }] }));
assert.ok(!plain["hud.gd"] && !plain["wander.gd"] && !/HUD/.test(plain["main.tscn"]));

// ---- the in-app game rules
const flat = (extra = []) => fromEditorScene({ title: "Sim", objects: extra, plan: { lighting: "day", spawnPoint: [0, 0.6, 0] } });
const settle = (sim, seconds = 1.5) => { for (let i = 0; i < seconds * 60; i++) sim.step(1 / 60, { x: 0, z: 0, jump: false }); };
{
  const sim = createSim(flat());
  settle(sim);
  assert.ok(sim.state.onGround, "player should land on the ground");
  assert.ok(Math.abs(sim.state.pos[1] - (-0.16 + 0.9)) < 0.02, "player should rest on the floor, y=" + sim.state.pos[1]);
  const x0 = sim.state.pos[0];
  for (let i = 0; i < 60; i++) sim.step(1 / 60, { x: 1, z: 0, jump: false });
  assert.ok(Math.abs(sim.state.pos[0] - x0 - 6) < 0.2, "one second of walking should cover about 6 units");
  sim.step(1 / 60, { x: 0, z: 0, jump: true });
  for (let i = 0; i < 10; i++) sim.step(1 / 60, { x: 0, z: 0, jump: false });
  assert.ok(sim.state.pos[1] > 0.9, "jump should leave the ground");
  settle(sim);
  assert.ok(sim.state.onGround, "player should land again");
}
{
  const wall = { id: "wall", name: "Wall", kind: "cube", position: [3, 1.5, 0], rotation: [0, 0, 0], scale: [0.5, 3, 6], color: "#888888" };
  const sim = createSim(flat([wall]));
  settle(sim);
  for (let i = 0; i < 240; i++) sim.step(1 / 60, { x: 1, z: 0, jump: false });
  assert.ok(sim.state.pos[0] < 3 - 0.25 - 0.4 + 0.01, "walls must block the player, x=" + sim.state.pos[0]);
}
{
  const curb = { id: "curb", name: "Curb", kind: "cube", position: [2, 0, 0], rotation: [0, 0, 0], scale: [2, 0.3, 6], color: "#999999" };
  const sim = createSim(flat([curb]));
  settle(sim);
  for (let i = 0; i < 120; i++) sim.step(1 / 60, { x: 1, z: 0, jump: false });
  assert.ok(sim.state.pos[0] > 3, "player should step up onto a low curb, x=" + sim.state.pos[0]);
}
{
  const coin = (id, x) => ({ id, name: "Coin", kind: "cylinder", position: [x, 0.5, 0], rotation: [0, 0, 0], scale: [0.5, 0.2, 0.5], color: "#e8b93a", group: id, behavior: "collectible" });
  const goal = { id: "flag", name: "Flag", kind: "cube", position: [8, 0.5, 0], rotation: [0, 0, 0], scale: [0.5, 1, 0.5], color: "#22aa55", group: "flag", behavior: "goal" };
  const sim = createSim(flat([coin("c1", 3), coin("c2", 5), goal]));
  assert.equal(sim.state.total, 2);
  settle(sim);
  const run = (n) => { for (let i = 0; i < n; i++) sim.step(1 / 60, { x: 1, z: 0, jump: false }); };
  run(60 * 1.9);
  assert.equal(sim.state.collected, 2, "both coins should be collected, got " + sim.state.collected);
  assert.ok(sim.state.won, "touching the goal after collecting everything should win");
  const early = createSim(flat([coin("c1", 12), goal]));
  settle(early);
  for (let i = 0; i < 120; i++) early.step(1 / 60, { x: 1, z: 0, jump: false });
  assert.ok(!early.state.won && /Collect everything/.test(early.state.message), "the goal must stay locked until everything is collected");
}
{
  const npc = (id) => ({ id, name: "Npc", kind: "cube", position: [5, 0.5, 5], rotation: [0, 0, 0], scale: [0.5, 1, 0.5], color: "#aa5533", group: "npc", behavior: "wander" });
  const sim = createSim(flat([npc("n")]));
  let moved = 0;
  for (let i = 0; i < 60 * 30; i++) {
    sim.step(1 / 60, { x: 0, z: 0, jump: false });
    const g = sim.groups[0];
    moved = Math.max(moved, Math.hypot(g.x - g.home[0], g.z - g.home[2]));
    assert.ok(Math.hypot(g.x - g.home[0], g.z - g.home[2]) <= 4.2, "wanderers stay near home");
  }
  assert.ok(moved > 0.5, "wanderers should actually wander");
}
// A full composed scene runs without errors and the player does not fall through.
{
  const r = buildScene(planLocally(descriptions[0], lib).plan, lib);
  const sim = createSim(fromEditorScene({ title: r.title, objects: r.objects, plan: r.plan }));
  for (let i = 0; i < 60 * 10; i++) sim.step(1 / 60, { x: Math.sin(i / 50), z: Math.cos(i / 70), jump: i % 90 === 0 });
  assert.ok(sim.state.pos.every(Number.isFinite) && sim.state.pos[1] > -1, "player stays in the world");
}

console.log("store checks passed: " + lib.length + " items in " + Object.keys(counts).length + " categories; " + descriptions.length + " scenes composed, exported and simulated");
