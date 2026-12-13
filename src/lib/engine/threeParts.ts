// Three.js meshes for scene shapes. Dimensions come from BASE_GEOMETRY, the same
// table the Godot exporter and the game rules use, so every view matches.

import * as THREE from "three";
import { BASE_GEOMETRY, type PrimitiveShape, type Vec3 } from "./sceneDocument";

export function geometryFor(shape: PrimitiveShape): THREE.BufferGeometry {
  switch (shape) {
    case "box": return new THREE.BoxGeometry(...BASE_GEOMETRY.box.size);
    case "sphere": return new THREE.SphereGeometry(BASE_GEOMETRY.sphere.radius, 24, 16);
    case "cylinder": return new THREE.CylinderGeometry(BASE_GEOMETRY.cylinder.radius, BASE_GEOMETRY.cylinder.radius, BASE_GEOMETRY.cylinder.height, 20);
    case "cone": return new THREE.ConeGeometry(BASE_GEOMETRY.cone.radius, BASE_GEOMETRY.cone.height, 16);
    case "torus": return new THREE.TorusGeometry(BASE_GEOMETRY.torus.ringRadius, BASE_GEOMETRY.torus.tubeRadius, 12, 28);
    case "plane": return new THREE.PlaneGeometry(...BASE_GEOMETRY.plane.size);
  }
}

export function makeMesh(shape: PrimitiveShape, position: Vec3, rotation: Vec3, scale: Vec3, color: string): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: shape === "plane" ? THREE.DoubleSide : THREE.FrontSide });
  const mesh = new THREE.Mesh(geometryFor(shape), material);
  mesh.position.set(...position);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2], "XYZ");
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      const m = o.material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else m.dispose();
    }
  });
}
