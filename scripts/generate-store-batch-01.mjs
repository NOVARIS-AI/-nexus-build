import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OBJExporter } from "three/addons/exporters/OBJExporter.js";

class NodeFileReader {
 result = null; onloadend = null; onerror = null;
 readAsArrayBuffer(blob) { blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.({target:this});}).catch(error=>this.onerror?.(error)); }
 readAsDataURL(blob) { blob.arrayBuffer().then(value=>{this.result="data:"+(blob.type||"application/octet-stream")+";base64,"+Buffer.from(value).toString("base64");this.onloadend?.({target:this});}).catch(error=>this.onerror?.(error)); }
}
globalThis.FileReader ??= NodeFileReader;
const out=".generated-store-assets";
await mkdir(out,{recursive:true});
const C={gold:0xe8b72e,silver:0xbfc8d2,ruby:0xb9233d,emerald:0x15945d,sapphire:0x2865c7,wood:0x87512e,darkWood:0x4c2d1d,iron:0x596675,stone:0x85888d,red:0xd52e42,blue:0x2868d8,parchment:0xdac294,flame:0xff8a22};
const mat=(color,metalness=0,roughness=.72)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
function box(g,s,p,c){const m=new THREE.Mesh(new THREE.BoxGeometry(...s),mat(c,(c===C.gold||c===C.iron)?0.55:0));m.position.set(...p);g.add(m);return m;}
function cylinder(g,r,h,p,c,n=24,top=r){const m=new THREE.Mesh(new THREE.CylinderGeometry(top,r,h,n),mat(c,(c===C.gold||c===C.iron)?0.65:0));m.position.set(...p);g.add(m);return m;}
function sphere(g,r,p,c,d=2){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,d),mat(c,.08,.3));m.position.set(...p);g.add(m);return m;}
function cone(g,r,h,p,c,n=12){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,n),mat(c,.12,.48));m.position.set(...p);g.add(m);return m;}
function make(id){
 const g=new THREE.Group();
 switch(id){
 case "01_gold_coin":case "02_silver_coin":{const c=id.includes("gold")?C.gold:C.silver;cylinder(g,.48,.13,[0,.18,0],c,48);cylinder(g,.37,.025,[0,.255,0],id.includes("gold")?0xffdc70:0xe5ebf1,48);const ring=new THREE.Mesh(new THREE.TorusGeometry(.39,.025,8,48),mat(c,.75,.25));ring.rotation.x=Math.PI/2;ring.position.y=.27;g.add(ring);break;}
 case "03_ruby_gem":case "04_emerald_gem":case "05_sapphire_gem":{const c=id.includes("ruby")?C.ruby:id.includes("emerald")?C.emerald:C.sapphire;const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.62,1),mat(c,.18,.22));gem.scale.set(.8,1.25,.8);gem.position.y=.72;g.add(gem);cylinder(g,.28,.1,[0,.12,0],C.iron,8);break;}
 case "06_wooden_crate":{box(g,[1.25,1.1,1.25],[0,.62,0],C.wood);for(const x of [-.48,.48])for(const z of [-.48,.48])box(g,[.12,1.18,.12],[x,.62,z],C.darkWood);for(const y of [.2,1.03]){box(g,[1.2,.1,.08],[0,y,.64],C.darkWood);box(g,[1.2,.1,.08],[0,y,-.64],C.darkWood);}break;}
 case "07_wooden_barrel":{cylinder(g,.49,1.35,[0,.72,0],C.wood,20,.42);for(const y of [.28,1.16]){const hoop=new THREE.Mesh(new THREE.TorusGeometry(.46,.045,10,32),mat(C.iron,.7,.35));hoop.rotation.x=Math.PI/2;hoop.position.y=y;g.add(hoop);}cylinder(g,.41,.05,[0,1.405,0],C.darkWood,20);break;}
 case "08_treasure_chest":{box(g,[1.5,.72,1],[0,.42,0],C.wood);box(g,[1.55,.16,1.04],[0,.84,0],C.darkWood);const lid=new THREE.Mesh(new THREE.SphereGeometry(.78,32,12,0,Math.PI*2,0,Math.PI/2),mat(C.wood));lid.scale.set(1,.55,.68);lid.position.y=.92;g.add(lid);for(const x of [-.58,.58])box(g,[.1,.95,1.04],[x,.52,0],C.gold);box(g,[.22,.28,.08],[0,.58,.55],C.gold);break;}
 case "09_health_potion":case "10_mana_potion":{const c=id.includes("health")?C.red:C.blue;sphere(g,.38,[0,.48,0],c,3);cylinder(g,.15,.35,[0,.86,0],c,20);cylinder(g,.19,.07,[0,1.07,0],C.gold,20);cylinder(g,.13,.2,[0,1.2,0],C.darkWood,12);break;}
 case "11_stone_pillar":{box(g,[.9,.2,.9],[0,.1,0],C.stone);cylinder(g,.34,1.55,[0,1,0],C.stone,20);box(g,[.9,.2,.9],[0,1.82,0],C.stone);box(g,[.72,.12,.72],[0,1.98,0],0xa5a7aa);break;}
 case "12_dungeon_floor_spikes":{box(g,[1.5,.14,1.5],[0,.07,0],C.iron);for(const x of [-.48,0,.48])for(const z of [-.48,0,.48])cone(g,.13,.48,[x,.37,z],C.stone,8);break;}
 case "13_wall_torch":{box(g,[.22,.18,.35],[0,.28,-.12],C.iron);cylinder(g,.075,.92,[0,.62,0],C.darkWood,12);cone(g,.19,.48,[0,1.32,0],C.flame,12);break;}
 case "14_gold_ingot":{box(g,[.95,.25,.56],[0,.17,0],C.gold);box(g,[.7,.18,.42],[0,.37,0],0xffd85a);break;}
 case "15_ancient_scroll":{box(g,[.9,.92,.07],[0,.65,0],C.parchment);for(const x of [-.48,.48])cylinder(g,.085,1.02,[x,.65,0],C.darkWood,16);for(const y of [.28,.48,.68,.88])box(g,[.48,.018,.012],[0,y,.045],0x9a8057);break;}
 }
 const bounds=new THREE.Box3().setFromObject(g),center=bounds.getCenter(new THREE.Vector3());
 g.position.x-=center.x;g.position.z-=center.z;g.position.y-=bounds.min.y;
 return g;
}
const ids=["01_gold_coin","02_silver_coin","03_ruby_gem","04_emerald_gem","05_sapphire_gem","06_wooden_crate","07_wooden_barrel","08_treasure_chest","09_health_potion","10_mana_potion","11_stone_pillar","12_dungeon_floor_spikes","13_wall_torch","14_gold_ingot","15_ancient_scroll"];
const gltf=new GLTFExporter(),obj=new OBJExporter();
for(const id of ids){
 const group=make(id);
 const binary=await gltf.parseAsync(group,{binary:true,onlyVisible:true});
 await writeFile(join(out,id+".glb"),Buffer.from(binary));
 await writeFile(join(out,id+".obj"),obj.parse(group),"utf8");
 console.log("Generated "+id);
 group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(m=>m.dispose());}});
}
console.log("Generated "+(ids.length*2)+" Store files in "+out);
