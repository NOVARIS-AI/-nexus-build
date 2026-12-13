// Nexus Play: the game rules for the in-app runtime, with no rendering code.
// Keeping the simulation pure makes it testable and lets any renderer (the
// Three.js view today, a native APK shell later) drive the same game.

import { collectGroups, worldAabb, type Aabb, type Behavior, type NexusSceneDocument, type Vec3 } from "../engine/sceneDocument.ts";

export type Input = { x: number; z: number; jump: boolean }; // x/z in -1..1

export const PLAYER = { half: [0.4, 0.9, 0.4] as Vec3, speed: 6, jump: 7.5, gravity: 20, stepUp: 0.4 };
const WANDER = { speed: 1.2, radius: 4 };

export type GroupState = {
  id: string; behavior?: Behavior; home: Vec3; bounds: Aabb;
  x: number; z: number; yaw: number; removed: boolean;
  target: [number, number]; wait: number; rand: () => number;
};

function seeded(text: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  a >>>= 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createSim(doc: NexusSceneDocument) {
  const groups = collectGroups(doc.entities);
  const active = groups.filter((g) => g.behavior);
  const grouped = new Set(active.flatMap((g) => g.members.map((m) => m.id)));
  const solids: Aabb[] = doc.entities.filter((e) => !grouped.has(e.id) && e.physics.body === "static").map(worldAabb);
  const spawn: Vec3 = [doc.spawn[0], doc.spawn[1] + 1, doc.spawn[2]];

  const groupStates: GroupState[] = active.map((g) => ({
    id: g.id, behavior: g.behavior, home: g.anchor, bounds: g.bounds, x: g.anchor[0], z: g.anchor[2], yaw: 0, removed: false,
    target: [g.anchor[0], g.anchor[2]], wait: 0, rand: seeded(g.id),
  }));

  const state = {
    pos: [...spawn] as Vec3, vel: [0, 0, 0] as Vec3, onGround: false,
    collected: 0, total: groupStates.filter((g) => g.behavior === "collectible").length,
    won: false, message: "", messageTime: 0, time: 0,
  };
  const [hx, hy, hz] = PLAYER.half;
  let steppable = false; // was the player on the ground at the start of this frame?

  const hits = (p: Vec3, b: Aabb) =>
    p[0] + hx > b.min[0] && p[0] - hx < b.max[0] && p[1] + hy > b.min[1] && p[1] - hy < b.max[1] && p[2] + hz > b.min[2] && p[2] - hz < b.max[2];
  const blocked = (p: Vec3) => solids.some((b) => hits(p, b));

  function moveAxis(axis: 0 | 1 | 2, delta: number) {
    if (delta === 0) return;
    const p = state.pos, half = PLAYER.half[axis];
    p[axis] += delta;
    for (const b of solids) {
      if (!hits(p, b)) continue;
      if (axis === 1) {
        if (delta < 0) { p[1] = b.max[1] + hy; state.onGround = true; } else p[1] = b.min[1] - hy;
        state.vel[1] = 0;
        continue;
      }
      // Walking into a low ledge: step up onto it instead of stopping.
      const lift = b.max[1] - (p[1] - hy);
      if (steppable && lift > 0 && lift <= PLAYER.stepUp) {
        const raised: Vec3 = [p[0], b.max[1] + hy + 0.001, p[2]];
        if (!blocked(raised)) { p[1] = raised[1]; continue; }
      }
      p[axis] = delta > 0 ? b.min[axis] - half : b.max[axis] + half;
    }
  }

  function updateGroups(dt: number) {
    for (const g of groupStates) {
      if (g.removed) continue;
      if (g.behavior === "wander") {
        if (g.wait > 0) { g.wait -= dt; continue; }
        const dx = g.target[0] - g.x, dz = g.target[1] - g.z, dist = Math.hypot(dx, dz);
        if (dist < 0.1) {
          g.wait = 0.5 + g.rand() * 2;
          const a = g.rand() * Math.PI * 2, r = 0.5 + g.rand() * (WANDER.radius - 0.5);
          g.target = [g.home[0] + Math.cos(a) * r, g.home[2] + Math.sin(a) * r];
        } else {
          const step = Math.min(dist, WANDER.speed * dt);
          g.x += (dx / dist) * step; g.z += (dz / dist) * step; g.yaw = Math.atan2(dx, dz);
        }
        continue;
      }
      const pad = 0.3, b = g.bounds;
      const touching = state.pos[0] + hx > b.min[0] - pad && state.pos[0] - hx < b.max[0] + pad && state.pos[1] + hy > b.min[1] - pad && state.pos[1] - hy < b.max[1] + pad && state.pos[2] + hz > b.min[2] - pad && state.pos[2] - hz < b.max[2] + pad;
      if (!touching) continue;
      if (g.behavior === "collectible") { g.removed = true; state.collected++; }
      else if (g.behavior === "goal" && !state.won) {
        if (state.collected >= state.total) { state.won = true; state.message = "You win!"; state.messageTime = Infinity; }
        else if (state.messageTime <= 0) { state.message = "Collect everything first (" + (state.total - state.collected) + " left)"; state.messageTime = 3; }
      }
    }
  }

  function step(dt: number, input: Input) {
    dt = Math.min(dt, 0.05);
    state.time += dt;
    if (state.messageTime !== Infinity && state.messageTime > 0) state.messageTime -= dt;
    const len = Math.hypot(input.x, input.z), k = len > 1 ? 1 / len : 1;
    const wasGround = state.onGround;
    steppable = wasGround;
    state.vel[0] = input.x * k * PLAYER.speed;
    state.vel[2] = input.z * k * PLAYER.speed;
    if (input.jump && wasGround) state.vel[1] = PLAYER.jump;
    state.vel[1] -= PLAYER.gravity * dt;
    state.onGround = false;
    moveAxis(0, state.vel[0] * dt);
    moveAxis(2, state.vel[2] * dt);
    moveAxis(1, state.vel[1] * dt);
    if (state.pos[1] < -15) { state.pos = [...spawn]; state.vel = [0, 0, 0]; }
    updateGroups(dt);
  }

  return { state, groups: groupStates, spawn, step };
}

export type Sim = ReturnType<typeof createSim>;
