import { useEffect, useMemo, useState } from "react";
import AssetPreviewEngine from "./AssetPreviewEngine";
import { storeAssetRegistry } from "../store/asset-registry";
import type { AssetPreviewDescriptor, StoreAssetFile, StoreAssetKind } from "../store/asset-types";

type Asset = {
 id: string; name: string; type: string; format: string; tag: string; description: string; color: string;
 kind: StoreAssetKind; formats: string[]; files: StoreAssetFile[];
 preview?: { imageUrl?: string; modelUrl?: string; posterUrl?: string }; licence: string;
};
type LibraryItem = { id: string; name: string; description: string; category: string; formats: string[]; addedAt: string };
const fallbackAssets: Asset[] = storeAssetRegistry.map(asset => ({
 id: asset.id, name: asset.name, type: asset.category,
 format: asset.files.length ? asset.formats.join(" / ") : "Interactive preview · files pending",
 tag: asset.tags[0] ?? "ASSET", description: asset.description, color: asset.displayColor ?? "Unspecified",
 kind: asset.kind, formats: asset.formats, files: asset.files, preview: asset.preview, licence: asset.licence
}));

function toAsset(raw: any): Asset {
 const files: StoreAssetFile[] = Array.isArray(raw.files) ? raw.files : [];
 const formats: string[] = Array.isArray(raw.formats) ? raw.formats : files.map(file => file.format);
 const tags: string[] = Array.isArray(raw.tags) ? raw.tags : [];
 return {
  id: String(raw.id), name: String(raw.name), type: String(raw.category ?? "Uncategorized"),
  format: files.length ? files.map(file => file.format).join(" / ") : "Interactive preview · files pending",
  tag: tags[0] ?? "ASSET", description: String(raw.description ?? ""),
  color: String(raw.displayColor ?? "Unspecified"), kind: (raw.kind ?? "model3d") as StoreAssetKind,
  formats, files, preview: raw.preview ?? {}, licence: String(raw.licence ?? "Licence not specified")
 };
}

export default function StorePage() {
 const [assets,setAssets]=useState<Asset[]>(fallbackAssets);
 const [category,setCategory]=useState("All assets");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<Asset|null>(null);
 const [library,setLibrary]=useState<LibraryItem[]>([]);
 const [libraryOpen,setLibraryOpen]=useState(false);
 const [notice,setNotice]=useState("");
 const [loading,setLoading]=useState(true);
 const [busyId,setBusyId]=useState("");
 const [blenderPrompt,setBlenderPrompt]=useState("Create a premium fantasy RPG gold coin with a raised crest, detailed milled edge, recessed engraving and polished metallic finish. Make it production-ready for a game inventory.");
 const [blenderJob,setBlenderJob]=useState<{id:string;status:string;assetName?:string;error?:string}|null>(null);
 const [blenderBusy,setBlenderBusy]=useState(false);
 const categories=useMemo(()=>["All assets",...Array.from(new Set(assets.map(a=>a.type))).sort()],[assets]);
 const filtered=useMemo(()=>assets.filter(a=>(category==="All assets"||a.type===category)&&(a.name+" "+a.type+" "+a.description+" "+a.tag).toLowerCase().includes(query.trim().toLowerCase())),[assets,category,query]);
 const libraryIds=useMemo(()=>new Set(library.map(item=>item.id)),[library]);

 useEffect(()=>{
  let active=true;
  fetch("/api/store/assets").then(async response=>{
   if(!response.ok)throw new Error("Catalogue service unavailable");
   return response.json();
  }).then(data=>{
   if(active&&Array.isArray(data.assets)&&data.assets.length)setAssets(data.assets.map(toAsset));
  }).catch(()=>{if(active)setNotice("Showing the built-in catalogue while the Store service reconnects.");})
   .finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[]);

 const loadLibrary=async()=>{
  try{
   const response=await fetch("/api/store/library",{credentials:"same-origin"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error??"Sign in is required to open My Library.");
   setLibrary(Array.isArray(data.items)?data.items.map((item:any)=>({id:item.id,name:item.name,description:item.description,category:item.category,formats:item.formats??[],addedAt:item.addedAt})):[]);
   setLibraryOpen(true);
  }catch(error){setNotice(error instanceof Error?error.message:"Could not open My Library. Sign in and try again.");}
 };

 const addToLibrary=async(asset:Asset)=>{
  setBusyId(asset.id);
  try{
   const response=await fetch("/api/store/library",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({assetId:asset.id})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error??"Could not save this asset.");
   setLibrary(current=>current.some(item=>item.id===asset.id)?current:[{id:asset.id,name:asset.name,description:asset.description,category:asset.type,formats:asset.files.map(file=>file.format),addedAt:data.addedAt??new Date().toISOString()},...current]);
   setNotice("Saved to your account's My Library.");
  }catch(error){setNotice(error instanceof Error?error.message:"Sign in through your workspace to save assets.");}
  finally{setBusyId("");}
 };

 const removeFromLibrary=async(id:string)=>{
  try{
   const response=await fetch("/api/store/library/"+encodeURIComponent(id),{method:"DELETE",credentials:"same-origin"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error??"Could not remove this asset.");
   setLibrary(current=>current.filter(item=>item.id!==id));
  }catch(error){setNotice(error instanceof Error?error.message:"Could not remove this asset.");}
 };

 const startBlenderProduction=async()=>{
  setBlenderBusy(true);
  try{
   const response=await fetch("/api/blender/jobs",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({assetId:"01_gold_coin",prompt:blenderPrompt})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error??"Could not queue Blender production.");
   setBlenderJob(data.job);
   setNotice("Production brief accepted. The remote Blender worker will create the actual asset when it claims the job.");
  }catch(error){setNotice(error instanceof Error?error.message:"Blender production could not be started.");}
  finally{setBlenderBusy(false);}
 };
 const checkBlenderProduction=async()=>{
  if(!blenderJob)return;
  setBlenderBusy(true);
  try{
   const response=await fetch("/api/blender/jobs/"+encodeURIComponent(blenderJob.id),{credentials:"same-origin"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error??"Could not read Blender job status.");
   setBlenderJob(data.job);
   if(data.job.status==="completed"){
    const catalogue=await fetch("/api/store/assets");
    if(catalogue.ok){const result=await catalogue.json();if(Array.isArray(result.assets))setAssets(result.assets.map(toAsset));}
    setNotice("Blender production completed and the asset files are published in the Store.");
   }else if(data.job.status==="failed")setNotice(data.job.error??"Blender production failed.");
  }catch(error){setNotice(error instanceof Error?error.message:"Could not refresh Blender production status.");}
  finally{setBlenderBusy(false);}
 };

 const previewDescriptor=(asset:Asset):AssetPreviewDescriptor=>({
  id:asset.id,name:asset.name,kind:asset.kind,files:asset.files,preview:asset.preview,
  modelId:asset.id
 });

 return <main className="store-page">
  <section className="store-promo">
   <div className="store-promo-grid" aria-hidden="true"><span/><span/><span/><span/></div>
   <div className="store-promo-copy"><span className="store-kicker">NEXUS ASSET STORE · PERMANENT CATALOGUE</span><h2>Real assets.<br/><em>Ready to explore.</em></h2><p>One permanent catalogue and preview engine. New assets arrive as files and metadata—not rebuilt pages.</p>
    <button className="store-cta" onClick={()=>document.getElementById("store-catalogue")?.scrollIntoView({behavior:"smooth"})}>Explore the Store <span>↗</span></button>
   </div><div className="store-promo-caption"><span>THE CREATOR ASSET LIBRARY</span><b>{String(assets.length).padStart(2,"0")} ASSETS</b></div>
  </section>
  <div className="store-toolbar"><div><span className="store-kicker">THE CATALOGUE</span><h2>Explore assets</h2><p>Inspect, download and save assets to your account.</p></div>
   <div className="store-search-wrap"><span>⌕</span><input aria-label="Search assets" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search the catalogue..."/></div>
  </div>
  <section className="store-blender-production">
   <div className="store-blender-copy"><span className="store-kicker">NEXUS AI × BLENDER</span><h3>Production workshop</h3><p>I design the asset brief and direct the scene. A remote Blender engine creates the actual 3D model, render and export files. First up: Phase 1 — Gold Coin.</p></div>
   <label htmlFor="blender-production-brief">Production brief</label>
   <textarea id="blender-production-brief" value={blenderPrompt} onChange={event=>setBlenderPrompt(event.target.value)} maxLength={1200} rows={3}/>
   <div className="store-blender-actions"><button className="store-cta" onClick={startBlenderProduction} disabled={blenderBusy||blenderPrompt.trim().length<12}>{blenderBusy?"Working…":"Send to Blender production"} <span>↗</span></button>
    {blenderJob&&<button className="store-blender-check" onClick={checkBlenderProduction} disabled={blenderBusy}>Check job</button>}
   </div>
   {blenderJob&&<div className="store-blender-job"><b>{blenderJob.assetName??"Gold Coin"} · {blenderJob.status.toUpperCase()}</b><span>Job {blenderJob.id}</span>{blenderJob.error&&<p>{blenderJob.error}</p>}</div>}
   <small>Production requires the remote Blender worker and Cloudflare R2 to be configured. The Store will only show downloadable files after real Blender exports are uploaded.</small>
  </section>
  <div className="store-account-bar"><span>{library.length} saved in this session view</span><button onClick={loadLibrary}>My Library <span>↗</span></button></div>
  <nav className="store-category-strip" aria-label="Asset categories">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</nav>
  <section id="store-catalogue" className="store-catalogue"><div className="store-section-heading"><div><span className="store-kicker">NEXUS STORE</span><h3>{category==="All assets"?"All assets":category}</h3></div><span className="store-result-count">{filtered.length} ITEMS</span></div>
   {loading&&<div className="store-loading">Connecting to the Store catalogue…</div>}
   {filtered.length?<div className="store-grid">{filtered.map(asset=><article className="store-card" key={asset.id}>
    <button className="store-card-preview" onClick={()=>setSelected(asset)} aria-label={"Open preview of "+asset.name}><AssetPreviewEngine asset={previewDescriptor(asset)} compact/><span className="store-preview-open">OPEN PREVIEW ↗</span></button>
    <div className="store-card-body"><div className="store-card-title-row"><h4>{asset.name}</h4><span className="store-free">FREE</span></div><p>{asset.description}</p><div className="store-card-meta"><span>{asset.tag}</span><span>{asset.color}</span></div><div className="store-card-footer"><span>{asset.format}</span><button onClick={()=>setSelected(asset)}>Inspect ↗</button></div></div>
   </article>)}</div>:!loading?<div className="store-empty"><b>No assets found</b><span>Try another search.</span><button onClick={()=>{setQuery("");setCategory("All assets");}}>Clear filters</button></div>:null}
  </section>
  {notice&&<div className="store-notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss">×</button></div>}
  {selected&&<div className="store-modal-backdrop" role="presentation" onClick={()=>setSelected(null)}><section className="store-detail-modal store-3d-detail" role="dialog" aria-modal="true" aria-labelledby="store-detail-title" onClick={e=>e.stopPropagation()}>
   <button className="store-modal-close" onClick={()=>setSelected(null)} aria-label="Close">×</button><div className="store-detail-viewer"><AssetPreviewEngine asset={previewDescriptor(selected)}/></div>
   <div className="store-detail-copy"><span className="store-kicker">{selected.tag} · NEXUS STORE</span><h3 id="store-detail-title">{selected.name}</h3><p>{selected.description}</p>
    <dl><div><dt>Category</dt><dd>{selected.type}</dd></div><div><dt>Available formats</dt><dd>{selected.files.length?selected.files.map(file=>file.format).join(" · "):"Preview only — files not uploaded yet"}</dd></div><div><dt>Colour / finish</dt><dd>{selected.color}</dd></div><div><dt>Licence</dt><dd>{selected.licence}</dd></div></dl>
    {selected.files.length>0&&<div className="store-downloads">{selected.files.map(file=><a key={file.format} href={file.url} download>{file.format} <span>↓</span></a>)}</div>}
    <button className="store-cta" disabled={busyId===selected.id||libraryIds.has(selected.id)} onClick={()=>addToLibrary(selected)}>{libraryIds.has(selected.id)?"Saved to My Library":busyId===selected.id?"Saving…":"Add to My Library"} <span>↗</span></button>
    <small>My Library is saved to your signed-in account. Download links appear when the publisher's binary files are present in R2.</small>
   </div>
  </section></div>}
  {libraryOpen&&<div className="store-modal-backdrop" role="presentation" onClick={()=>setLibraryOpen(false)}><section className="store-library-modal" role="dialog" aria-modal="true" aria-labelledby="store-library-title" onClick={e=>e.stopPropagation()}>
   <div className="store-library-head"><div><span className="store-kicker">YOUR ACCOUNT</span><h3 id="store-library-title">My Library</h3></div><button className="store-modal-close" onClick={()=>setLibraryOpen(false)} aria-label="Close">×</button></div>
   {library.length?<div className="store-library-list">{library.map(item=><article key={item.id}><div><b>{item.name}</b><span>{item.category} · {item.formats.join(" / ")||"Preview"}</span></div><button onClick={()=>removeFromLibrary(item.id)}>Remove</button></article>)}</div>:<div className="store-library-empty"><b>Your library is empty.</b><span>Save assets from the Store and they will appear here on your account.</span></div>}
  </section></div>}
 </main>;
}
