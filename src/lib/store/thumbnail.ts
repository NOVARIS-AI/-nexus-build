// Item thumbnails, drawn with one shared WebGL renderer and cached.

import * as THREE from "three";
import { disposeTree, makeMesh } from "../engine/threeParts";
import type { StoreItem } from "./types";

let renderer: THREE.WebGLRenderer | null = null;
let failed = false;
const cache = new Map<string, string>();

export function thumbnail(item: StoreItem): string {
  const key = item.id + ":" + item.parts.map((p) => p.color).join("") + item.size.h;
  const hit = cache.get(key);
  if (hit) return hit;
  if (failed) return "";
  try {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(176, 132, false);
    }
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#dfeaff", "#3a3f35", 2.2));
    const sun = new THREE.DirectionalLight("#fff1d6", 2.4);
    sun.position.set(4, 8, 6);
    scene.add(sun);
    const group = new THREE.Group();
    for (const p of item.parts) group.add(makeMesh(p.shape, p.position, p.rotation, p.scale, p.color));
    scene.add(group);
    const { w, h, d } = item.size, span = Math.max(w, h, d, 0.8);
    const camera = new THREE.PerspectiveCamera(35, 176 / 132, 0.1, 400);
    camera.position.set(span * 1.25, h / 2 + span * 0.7, span * 1.7 + 0.6);
    camera.lookAt(0, h / 2, 0);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL("image/png");
    disposeTree(scene);
    cache.set(key, url);
    return url;
  } catch {
    failed = true;
    return "";
  }
}
