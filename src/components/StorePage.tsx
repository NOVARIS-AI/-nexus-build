import { useMemo, useState } from "react";
import AssetPreviewEngine from "./AssetPreviewEngine";
import { storeAssetRegistry } from "../store/asset-registry";

type Category = "All assets" | "Loot & props" | "Dungeon architecture";
const categories: Category[] = ["All assets","Loot & props","Dungeon architecture"];
const assets = storeAssetRegistry.map(asset => ({
 id: asset.id,
 name: asset.name,
 type: asset.category,
 format: asset.files.length ? asset.formats.join(" / ") : "3D preview · GLB / OBJ pending",
 tag: asset.tags[0] ?? "ASSET",
 description: asset.description,
 color: asset.displayColor ?? "Unspecified",
}));
type Asset = typeof assets[number];

export default function StorePage() {
 const [category,setCategory]=useState<Category>("All assets");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<Asset|null>(null);
 const [library,setLibrary]=useState<string[]>([]);
 const [notice,setNotice]=useState("");
 const filtered=useMemo(()=>assets.filter(a=>(category==="All assets"||a.type===category)&&(a.name+" "+a.type+" "+a.description+" "+a.tag).toLowerCase().includes(query.trim().toLowerCase())),[category,query]);
 const addToLibrary=(id:string)=>{setLibrary(v=>v.includes(id)?v:[...v,id]);setNotice("Added to My Library. Downloadable model files are the next storage connection.");};
 return <main className="store-page">
  <section className="store-promo">
   <div className="store-promo-grid" aria-hidden="true"><span/><span/><span/><span/></div>
   <div className="store-promo-copy"><span className="store-kicker">NEXUS ASSET STORE · BATCH 01</span><h2>Real assets.<br/><em>Ready to explore.</em></h2><p>Inspect every item as a live 3D model. Drag to rotate and scroll to zoom.</p>
    <button className="store-cta" onClick={()=>document.getElementById("store-catalogue")?.scrollIntoView({behavior:"smooth"})}>Explore 15 assets <span>↗</span></button>
   </div><div className="store-promo-caption"><span>RPG LOOT & DUNGEON PROPS</span><b>01 / 15</b></div>
  </section>
  <div className="store-toolbar"><div><span className="store-kicker">THE CATALOGUE</span><h2>Batch 01 · RPG Loot & Dungeon Props</h2><p>15 individual 3D objects with interactive previews.</p></div>
   <div className="store-search-wrap"><span>⌕</span><input aria-label="Search assets" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search the 3D catalogue..."/></div>
  </div>
  <nav className="store-category-strip" aria-label="Asset categories">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</nav>
  <section id="store-catalogue" className="store-catalogue"><div className="store-section-heading"><div><span className="store-kicker">BATCH 01</span><h3>{category==="All assets"?"All 3D assets":category}</h3></div><span className="store-result-count">{filtered.length} / 15 ITEMS</span></div>
   {filtered.length?<div className="store-grid">{filtered.map(asset=><article className="store-card" key={asset.id}>
    <button className="store-card-preview" onClick={()=>setSelected(asset)} aria-label={"Open 3D preview of "+asset.name}><AssetPreviewEngine asset={{ id: asset.id, name: asset.name, kind: "model3d", modelId: asset.id, files: [] }} compact/><span className="store-preview-open">OPEN 3D VIEW ↗</span></button>
    <div className="store-card-body"><div className="store-card-title-row"><h4>{asset.name}</h4><span className="store-free">FREE</span></div><p>{asset.description}</p><div className="store-card-meta"><span>{asset.tag}</span><span>{asset.color}</span></div><div className="store-card-footer"><span>{asset.format}</span><button onClick={()=>setSelected(asset)}>Inspect model ↗</button></div></div>
   </article>)}</div>:<div className="store-empty"><b>No assets found</b><span>Try another search.</span><button onClick={()=>{setQuery("");setCategory("All assets");}}>Clear filters</button></div>}
  </section>
  {library.length>0&&<div className="store-tray"><span><b>{library.length}</b> {library.length===1?"asset":"assets"} in My Library</span><button onClick={()=>setNotice("My Library selection is saved for this session. Persistent account storage will be connected separately.")}>View My Library ↗</button></div>}
  {notice&&<div className="store-notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss">×</button></div>}
  {selected&&<div className="store-modal-backdrop" role="presentation" onClick={()=>setSelected(null)}><section className="store-detail-modal store-3d-detail" role="dialog" aria-modal="true" aria-labelledby="store-detail-title" onClick={e=>e.stopPropagation()}>
   <button className="store-modal-close" onClick={()=>setSelected(null)} aria-label="Close">×</button><div className="store-detail-viewer"><AssetPreviewEngine asset={{ id: selected.id, name: selected.name, kind: "model3d", modelId: selected.id, files: [] }}/></div>
   <div className="store-detail-copy"><span className="store-kicker">{selected.tag} · BATCH 01</span><h3 id="store-detail-title">{selected.name}</h3><p>{selected.description}</p>
    <dl><div><dt>Category</dt><dd>{selected.type}</dd></div><div><dt>Formats</dt><dd>GLB · OBJ planned</dd></div><div><dt>Colour / finish</dt><dd>{selected.color}</dd></div><div><dt>Licence</dt><dd>Pending publisher assignment</dd></div></dl>
    <button className="store-cta" onClick={()=>{addToLibrary(selected.id);setSelected(null);}}>Add to My Library <span>↗</span></button>
    <small>Interactive procedural 3D preview. Downloadable GLB/OBJ file delivery and persistent library storage are not connected in this step.</small>
   </div>
  </section></div>}
 </main>;
}
