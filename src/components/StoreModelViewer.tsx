import { useEffect, useRef } from "react";
import * as THREE from "three";

type Props = { modelId: string; compact?: boolean };

const mats = {
  gold: 0xe8b72e, silver: 0xbfc8d2, ruby: 0xb9233d, emerald: 0x15945d,
  sapphire: 0x2865c7, wood: 0x87512e, darkWood: 0x4c2d1d,
  iron: 0x596675, stone: 0x85888d, red: 0xd52e42, blue: 0x2868d8,
  parchment: 0xdac294, flame: 0xff8a22
};

function material(color: number, metalness = 0, roughness = 0.72) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}
function addBox(g: THREE.Group, size: [number,number,number], pos: [number,number,number], color: number, bevel = false) {
  const geo = new THREE.BoxGeometry(...size);
  const mesh = new THREE.Mesh(geo, material(color, color === mats.gold || color === mats.iron ? .55 : 0));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
  return mesh;
}
function addCylinder(g: THREE.Group, radius: number, height: number, pos: [number,number,number], color: number, segments=24, radiusTop=radius) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radius, height, segments), material(color, color === mats.gold || color === mats.iron ? .65 : 0));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function addSphere(g: THREE.Group, radius: number, pos: [number,number,number], color: number, detail=2) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), material(color, .08, .3));
  mesh.position.set(...pos); mesh.castShadow = true; g.add(mesh); return mesh;
}
function addCone(g: THREE.Group, radius: number, height: number, pos: [number,number,number], color: number, segments=12) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(radius,height,segments), material(color, .12, .48));
  mesh.position.set(...pos); mesh.castShadow = true; g.add(mesh); return mesh;
}
function buildModel(id: string) {
  const g = new THREE.Group();
  switch(id) {
    case "01_gold_coin": case "02_silver_coin": {
      const c=id.includes("gold")?mats.gold:mats.silver;
      addCylinder(g,.48,.13,[0,.18,0],c,48);
      addCylinder(g,.37,.025,[0,.255,0],id.includes("gold")?0xffdc70:0xe5ebf1,48);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.39,.025,8,48),material(c,.75,.25)); ring.rotation.x=Math.PI/2; ring.position.y=.27; g.add(ring);
      break;
    }
    case "03_ruby_gem": case "04_emerald_gem": case "05_sapphire_gem": {
      const c=id.includes("ruby")?mats.ruby:id.includes("emerald")?mats.emerald:mats.sapphire;
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.62,1),material(c,.18,.22)); gem.scale.set(.8,1.25,.8); gem.position.y=.72; gem.castShadow=true; g.add(gem);
      addCylinder(g,.28,.1,[0,.12,0],mats.iron,8);
      break;
    }
    case "06_wooden_crate": {
      addBox(g,[1.25,1.1,1.25],[0,.62,0],mats.wood);
      for(const x of [-.48,.48]) for(const z of [-.48,.48]) addBox(g,[.12,1.18,.12],[x,.62,z],mats.darkWood);
      for(const y of [.2,1.03]) { addBox(g,[1.2,.1,.08],[0,y,.64],mats.darkWood); addBox(g,[1.2,.1,.08],[0,y,-.64],mats.darkWood); }
      break;
    }
    case "07_wooden_barrel": {
      addCylinder(g,.49,1.35,[0,.72,0],mats.wood,20,.42);
      for(const y of [.28,1.16]) { const hoop=new THREE.Mesh(new THREE.TorusGeometry(.46,.045,10,32),material(mats.iron,.7,.35)); hoop.rotation.x=Math.PI/2; hoop.position.y=y; g.add(hoop); }
      addCylinder(g,.41,.05,[0,1.405,0],mats.darkWood,20);
      break;
    }
    case "08_treasure_chest": {
      addBox(g,[1.5,.72,1],[0,.42,0],mats.wood);
      addBox(g,[1.55,.16,1.04],[0,.84,0],mats.darkWood);
      const lid=new THREE.Mesh(new THREE.SphereGeometry(.78,32,12,0,Math.PI*2,0,Math.PI/2),material(mats.wood)); lid.scale.set(1,.55,.68); lid.position.y=.92; lid.castShadow=true; g.add(lid);
      for(const x of [-.58,.58]) addBox(g,[.1,.95,1.04],[x,.52,0],mats.gold);
      addBox(g,[.22,.28,.08],[0,.58,.55],mats.gold);
      break;
    }
    case "09_health_potion": case "10_mana_potion": {
      const c=id.includes("health")?mats.red:mats.blue;
      addSphere(g,.38,[0,.48,0],c,3);
      addCylinder(g,.15,.35,[0,.86,0],c,20);
      addCylinder(g,.19,.07,[0,1.07,0],mats.gold,20);
      addCylinder(g,.13,.2,[0,1.2,0],mats.darkWood,12);
      break;
    }
    case "11_stone_pillar": {
      addBox(g,[.9,.2,.9],[0,.1,0],mats.stone);
      addCylinder(g,.34,1.55,[0,1,0],mats.stone,20);
      addBox(g,[.9,.2,.9],[0,1.82,0],mats.stone);
      addBox(g,[.72,.12,.72],[0,1.98,0],0xa5a7aa);
      break;
    }
    case "12_dungeon_floor_spikes": {
      addBox(g,[1.5,.14,1.5],[0,.07,0],mats.iron);
      for(const x of [-.48,0,.48]) for(const z of [-.48,0,.48]) addCone(g,.13,.48,[x,.37,z],mats.stone,8);
      break;
    }
    case "13_wall_torch": {
      addBox(g,[.22,.18,.35],[0,.28,-.12],mats.iron);
      addCylinder(g,.075,.92,[0,.62,0],mats.darkWood,12);
      addCone(g,.19,.48,[0,1.32,0],mats.flame,12);
      const glow=new THREE.PointLight(0xff8b31,1.5,3); glow.position.set(0,1.3,.1); g.add(glow);
      break;
    }
    case "14_gold_ingot": {
      addBox(g,[.95,.25,.56],[0,.17,0],mats.gold);
      addBox(g,[.7,.18,.42],[0,.37,0],0xffd85a);
      break;
    }
    case "15_ancient_scroll": {
      addBox(g,[.9,.92,.07],[0,.65,0],mats.parchment);
      for(const x of [-.48,.48]) addCylinder(g,.085,1.02,[x,.65,0],mats.darkWood,16);
      for(const y of [.28,.48,.68,.88]) addBox(g,[.48,.018,.012],[0,y,.045],0x9a8057);
      break;
    }
  }
  // Centre the model over the ground and add a subtle studio plinth.
  const box = new THREE.Box3().setFromObject(g), center=box.getCenter(new THREE.Vector3());
  g.position.x -= center.x; g.position.z -= center.z; g.position.y -= box.min.y;
  return g;
}

export default function StoreModelViewer({modelId, compact=false}: Props) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=host.current; if(!el) return;
    const scene=new THREE.Scene(); scene.background=new THREE.Color("#111a1d");
    const camera=new THREE.PerspectiveCamera(36,1,.1,100); camera.position.set(3.2,2.4,4.2); camera.lookAt(0,.7,0);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    el.replaceChildren(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xdceaff,0x414b3d,2.2));
    const key=new THREE.DirectionalLight(0xffedcf,3.1); key.position.set(4,7,5); key.castShadow=true; scene.add(key);
    const fill=new THREE.DirectionalLight(0x8cb7ff,1.2); fill.position.set(-4,3,-3); scene.add(fill);
    const floor=new THREE.Mesh(new THREE.CircleGeometry(2.2,64),new THREE.MeshStandardMaterial({color:0x202c2e,roughness:.95}));
    floor.rotation.x=-Math.PI/2; floor.position.y=-.025; floor.receiveShadow=true; scene.add(floor);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.55,.009,6,96),new THREE.MeshBasicMaterial({color:0x547365}));
    ring.rotation.x=Math.PI/2; ring.position.y=.005; scene.add(ring);
    const model=buildModel(modelId); scene.add(model);
    let frame=0,active=true,drag=false,lastX=0,lastY=0;
    const resize=()=>{const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};
    resize(); const observer=new ResizeObserver(resize); observer.observe(el);
    const canvas=renderer.domElement;
    const down=(e:PointerEvent)=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);};
    const move=(e:PointerEvent)=>{if(!drag)return;model.rotation.y+=(e.clientX-lastX)*.012;model.rotation.x=Math.max(-.35,Math.min(.35,model.rotation.x+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY;};
    const up=()=>{drag=false;};
    const wheel=(e:WheelEvent)=>{e.preventDefault();camera.position.multiplyScalar(e.deltaY>0?1.08:.92);camera.position.clampLength(2.2,9);camera.lookAt(0,.7,0);};
    canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);canvas.addEventListener("wheel",wheel,{passive:false});
    const animate=()=>{if(!active)return;frame=requestAnimationFrame(animate);if(!drag)model.rotation.y+=.004;renderer.render(scene,camera);};animate();
    return()=>{active=false;cancelAnimationFrame(frame);observer.disconnect();canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);canvas.removeEventListener("wheel",wheel);model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});renderer.dispose();el.replaceChildren();};
  },[modelId]);
  return <div className={compact?"store-model-viewer compact":"store-model-viewer"} ref={host} aria-label="Interactive 3D asset preview"><span className="store-3d-hint">DRAG TO ROTATE · SCROLL TO ZOOM</span></div>;
}
