import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import StoreModelViewer from "./StoreModelViewer";
import type { AssetPreviewDescriptor } from "../store/asset-types";

type Props = { asset: AssetPreviewDescriptor; compact?: boolean };

/**
 * Permanent multi-format preview host.
 * The Store calls this once for every asset; format-specific renderers are selected here.
 */
export default function AssetPreviewEngine({ asset, compact = false }: Props) {
  const [text, setText] = useState("");
  const modelHost = useRef<HTMLDivElement>(null);
  const fileUrl = asset.src || asset.files.find(file => file.role === "primary")?.url || asset.files[0]?.url || "";
  const modelUrl = asset.files.find(file => file.format.toLowerCase() === "glb" && file.role !== "preview")?.url || fileUrl;

  useEffect(() => {
    if (asset.kind !== "code" && asset.kind !== "document") { setText(""); return; }
    if (!asset.text && !fileUrl) { setText("Preview will appear when the source file is connected."); return; }
    if (asset.text) { setText(asset.text.slice(0, 16000)); return; }
    let active = true;
    fetch(fileUrl).then(response => {
      if (!response.ok) throw new Error("File unavailable");
      return response.text();
    }).then(value => { if (active) setText(value.slice(0, 16000)); })
      .catch(() => { if (active) setText("Text preview unavailable. The original file can still be attached to this asset record."); });
    return () => { active = false; };
  }, [asset.id, asset.kind, asset.text, fileUrl]);

  useEffect(() => {
    if (asset.kind !== "model3d" || !modelUrl || !modelHost.current) return;
    const host = modelHost.current;
    let active = true, frame = 0, dragging = false, lastX = 0, lastY = 0;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#111a1d");
    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);
    camera.position.set(3.2, 2.5, 4.2);
    camera.lookAt(0, 0.6, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.replaceChildren(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xe4edff, 0x42483d, 2.1));
    const key = new THREE.DirectionalLight(0xffedcf, 3);
    key.position.set(4, 7, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8cb7ff, 1.1);
    fill.position.set(-4, 3, -3);
    scene.add(fill);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.MeshStandardMaterial({ color: 0x202c2e, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.025;
    scene.add(floor);
    let model: THREE.Object3D | null = null;
    const loader = new GLTFLoader();
    loader.load(modelUrl, gltf => {
      if (!active) {
        gltf.scene.traverse(object => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach(material => material.dispose());
          }
        });
        return;
      }
      model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const maxAxis = Math.max(size.x, size.y, size.z) || 1;
      model.scale.setScalar(2.1 / maxAxis);
      const scaledBounds = new THREE.Box3().setFromObject(model);
      model.position.y -= scaledBounds.min.y;
      scene.add(model);
    }, undefined, () => {
      if (active) host.dataset.previewError = "true";
    });
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    const canvas = renderer.domElement;
    const down = (event: PointerEvent) => { dragging = true; lastX = event.clientX; lastY = event.clientY; canvas.setPointerCapture(event.pointerId); };
    const move = (event: PointerEvent) => {
      if (!dragging || !model) return;
      model.rotation.y += (event.clientX - lastX) * 0.012;
      model.rotation.x = Math.max(-0.45, Math.min(0.45, model.rotation.x + (event.clientY - lastY) * 0.006));
      lastX = event.clientX; lastY = event.clientY;
    };
    const up = () => { dragging = false; };
    const wheel = (event: WheelEvent) => { event.preventDefault(); camera.position.multiplyScalar(event.deltaY > 0 ? 1.08 : 0.92); camera.position.clampLength(2.2, 10); camera.lookAt(0, 0.6, 0); };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    const animate = () => {
      if (!active) return;
      frame = requestAnimationFrame(animate);
      if (model && !dragging) model.rotation.y += 0.003;
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      active = false; cancelAnimationFrame(frame); observer.disconnect();
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => material.dispose());
        }
      });
      renderer.dispose(); host.replaceChildren();
    };
  }, [asset.id, asset.kind, modelUrl]);

  if (asset.kind === "model3d") {
    // Existing procedural previews remain the zero-file fallback for the first catalogue batch.
    if (!modelUrl && asset.modelId) return <StoreModelViewer modelId={asset.modelId} compact={compact} />;
    if (!modelUrl && asset.modelId) return <StoreModelViewer modelId={asset.modelId} compact={compact} />;
    return <div className={compact ? "store-model-viewer compact" : "store-model-viewer"} ref={modelHost} aria-label={asset.name + " 3D preview"}><span className="store-3d-hint">DRAG TO ROTATE · SCROLL TO ZOOM</span></div>;
  }
  if (asset.kind === "image" || asset.kind === "material" || asset.kind === "vfx") return fileUrl ? <div className="asset-engine-media"><img src={fileUrl} alt={asset.name} loading="lazy" /></div> : <PreviewEmpty label="Image preview will appear when files are attached." />;
  if (asset.kind === "audio") return fileUrl ? <div className="asset-engine-audio"><div className="asset-engine-icon">♫</div><strong>{asset.name}</strong><audio controls preload="metadata" src={fileUrl}>Audio preview unavailable.</audio></div> : <PreviewEmpty label="Audio preview will appear when a file is attached." />;
  if (asset.kind === "video" || asset.kind === "animation") return fileUrl ? <video className="asset-engine-video" controls playsInline preload="metadata" poster={asset.posterUrl}><source src={fileUrl} /></video> : <PreviewEmpty label="Motion preview will appear when a file is attached." />;
  if (asset.kind === "document" && fileUrl && /\.pdf($|\?)/i.test(fileUrl)) return <iframe className="asset-engine-document" src={fileUrl} title={asset.name + " preview"} />;
  if (asset.kind === "code" || asset.kind === "document") return <pre className="asset-engine-code">{text || "Source preview will appear when a file is attached."}</pre>;
  if (asset.kind === "font") return <div className="asset-engine-font" style={{ fontFamily: "inherit" }}>Aa Bb Cc 123<br/><small>Font specimen · connect font file to load the family</small></div>;
  return <PreviewEmpty label="This asset type is registered. Its specialised preview will appear when its renderer is connected." />;
}

function PreviewEmpty({ label }: { label: string }) {
  return <div className="asset-engine-empty"><span>◇</span><p>{label}</p></div>;
}
