import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { collectGroups, type NexusSceneDocument } from "../lib/engine/sceneDocument";
import { disposeTree, makeMesh } from "../lib/engine/threeParts";
import { createSim } from "../lib/play/sim";

type Props = { doc: NexusSceneDocument; onClose: () => void };
type Hud = { collected: number; total: number; message: string; won: boolean };

const LIGHT = {
  day: { hemi: ["#b9d7ff", "#29301f", 2], sun: ["#ffd5a1", 3] },
  sunset: { hemi: ["#f1a77c", "#46313c", 1.5], sun: ["#ff9b62", 2.1] },
  night: { hemi: ["#526d9a", "#111827", 1.05], sun: ["#8aa8df", 0.65] },
} as const;

// The in-app game runtime. It plays the same scene document the Godot export
// uses, with the shared game rules from lib/play/sim, so what you test here is
// what you get in the exported game.
export default function PlayView({ doc, onClose }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const stick = useRef({ x: 0, z: 0 });
  const jumpQueued = useRef(false);
  const [hud, setHud] = useState<Hud>({ collected: 0, total: 0, message: "", won: false });
  const [error, setError] = useState("");
  const [restart, setRestart] = useState(0);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
    catch { setError("This device could not start 3D graphics (WebGL)."); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const sim = createSim(doc);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(doc.environment.skyColor);
    scene.fog = new THREE.Fog(doc.environment.skyColor, 25, 70);
    const L = LIGHT[doc.environment.lighting];
    scene.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
    const sun = new THREE.DirectionalLight(L.sun[0], L.sun[1]);
    sun.position.set(7, 12, 5);
    sun.castShadow = true;
    sun.shadow.camera.left = -25; sun.shadow.camera.right = 25; sun.shadow.camera.top = 25; sun.shadow.camera.bottom = -25;
    scene.add(sun);

    // Entities in a behaviour group live inside a THREE.Group at the group's anchor, so the whole
    // object (an NPC, a coin) can move, turn and disappear together.
    const holders = new Map<string, THREE.Group>();
    for (const g of collectGroups(doc.entities)) {
      if (!g.behavior) continue;
      const holder = new THREE.Group();
      holder.position.set(g.anchor[0], 0, g.anchor[2]);
      for (const m of g.members) holder.add(makeMesh(m.shape, [m.transform.position[0] - g.anchor[0], m.transform.position[1], m.transform.position[2] - g.anchor[2]], m.transform.rotation, m.transform.scale, m.material.color));
      scene.add(holder);
      holders.set(g.id, holder);
    }
    for (const e of doc.entities) {
      if (e.group && holders.has(e.group)) continue;
      scene.add(makeMesh(e.shape, e.transform.position, e.transform.rotation, e.transform.scale, e.material.color));
    }

    const player = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.0, 4, 12), new THREE.MeshStandardMaterial({ color: "#47d7c5", roughness: 0.6 }));
    player.castShadow = true;
    scene.add(player);

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 150);
    const camPos = new THREE.Vector3(sim.spawn[0], sim.spawn[1] + 3.2, sim.spawn[2] + 6);
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const down = (e: KeyboardEvent) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      keys.current.add(e.code);
      if (e.code === "Space") jumpQueued.current = true;
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    let frame = 0, last = performance.now(), hudClock = 0, active = true;
    const loop = (now: number) => {
      if (!active) return;
      frame = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const k = keys.current;
      let x = stick.current.x, z = stick.current.z;
      if (k.has("KeyA") || k.has("ArrowLeft")) x -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) x += 1;
      if (k.has("KeyW") || k.has("ArrowUp")) z -= 1;
      if (k.has("KeyS") || k.has("ArrowDown")) z += 1;
      sim.step(dt, { x, z, jump: jumpQueued.current || k.has("Space") });
      jumpQueued.current = false;

      const p = sim.state.pos;
      player.position.set(p[0], p[1], p[2]);
      if (x || z) player.rotation.y = Math.atan2(x, z);
      for (const g of sim.groups) {
        const holder = holders.get(g.id);
        if (!holder) continue;
        holder.visible = !g.removed;
        if (g.behavior === "wander") { holder.position.set(g.x, 0, g.z); holder.rotation.y = g.yaw; }
        else { holder.rotation.y += dt * 1.8; holder.position.y = Math.sin(sim.state.time * 3 + g.home[0]) * 0.08; }
      }
      const want = new THREE.Vector3(p[0], p[1] + 2.3, p[2] + 6);
      camPos.lerp(want, 1 - Math.exp(-6 * dt));
      camera.position.copy(camPos);
      camera.lookAt(p[0], p[1] + 0.4, p[2]);
      renderer.render(scene, camera);

      hudClock += dt;
      if (hudClock > 0.1) {
        hudClock = 0;
        const s = sim.state;
        const message = s.messageTime > 0 ? s.message : "";
        setHud((prev) => (prev.collected === s.collected && prev.total === s.total && prev.message === message && prev.won === s.won ? prev : { collected: s.collected, total: s.total, message, won: s.won }));
      }
    };
    frame = requestAnimationFrame(loop);

    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      disposeTree(scene);
      player.geometry.dispose();
      (player.material as THREE.Material).dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [doc, restart]);

  // On-screen thumbstick for phones.
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const moveStick = (e: React.PointerEvent) => {
    const r = padRef.current?.getBoundingClientRect();
    if (!r) return;
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy), k = len > 1 ? 1 / len : 1;
    stick.current = { x: dx * k, z: dy * k };
    setKnob({ x: dx * k, y: dy * k });
  };
  const endStick = () => { stick.current = { x: 0, z: 0 }; setKnob({ x: 0, y: 0 }); };

  return <div className="play-overlay" role="dialog" aria-label="Play your game">
    <div className="play-stage" ref={host}/>
    <div className="play-hud">
      <div><b>{doc.title}</b>{hud.total > 0 && <span>Collected {hud.collected} / {hud.total}</span>}</div>
      <div className="play-actions"><button onClick={() => setRestart(n => n + 1)}>↻ Restart</button><button onClick={onClose}>✕ Close</button></div>
    </div>
    {(hud.message || hud.won) && <div className={"play-banner" + (hud.won ? " play-won" : "")}>{hud.message || "You win!"}</div>}
    {error && <div className="play-banner">{error}</div>}
    <div className="play-help">WASD / arrows to move · Space to jump</div>
    <div className="play-pad" ref={padRef} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); moveStick(e); }} onPointerMove={e => { if (e.buttons || e.pointerType === "touch") moveStick(e); }} onPointerUp={endStick} onPointerCancel={endStick} aria-label="Move">
      <i style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }}/>
    </div>
    <button className="play-jump" onPointerDown={() => { jumpQueued.current = true; }} aria-label="Jump">⤒</button>
  </div>;
}
