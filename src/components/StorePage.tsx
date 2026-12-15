import { useMemo, useState } from "react";

type Category = "All assets" | "3D models" | "Environments" | "Characters" | "2D assets" | "Animation" | "Audio" | "Game templates" | "Tools";

const categories: Category[] = ["All assets", "3D models", "Environments", "Characters", "2D assets", "Animation", "Audio", "Game templates", "Tools"];
const assets = [
  { id:"modular-city", name:"Modular City Starter Kit", type:"Environments", format:"3D environment", tag:"WORLD BUILDING", price:"FREE", tone:"city", description:"A modular urban scene starter for streets, neighbourhoods and city exploration." },
  { id:"stylized-hero", name:"Stylized Hero Character", type:"Characters", format:"3D character", tag:"CHARACTER", price:"FREE", tone:"hero", description:"A flexible character base intended for prototyping and character workflows." },
  { id:"forest-pack", name:"Woodland Environment Pack", type:"Environments", format:"Environment pack", tag:"NATURE", price:"FREE", tone:"forest", description:"A nature-themed scene collection for forests, trails and outdoor levels." },
  { id:"ui-kit", name:"Game Interface Essentials", type:"2D assets", format:"2D interface kit", tag:"USER INTERFACE", price:"FREE", tone:"ui", description:"A starter set of interface building blocks for game menus and HUD concepts." },
  { id:"motion-set", name:"Character Motion Set", type:"Animation", format:"Animation resource", tag:"ANIMATION", price:"FREE", tone:"motion", description:"A starter animation resource collection for testing character movement." },
  { id:"racing-template", name:"Arcade Racing Template", type:"Game templates", format:"Game template", tag:"STARTER PROJECT", price:"FREE", tone:"race", description:"A starting point for experimenting with arcade racing mechanics and tracks." },
  { id:"prop-kit", name:"Everyday Prop Collection", type:"3D models", format:"3D model pack", tag:"PROPS", price:"FREE", tone:"props", description:"A general-purpose collection of scene props for blockouts and set dressing." },
  { id:"audio-fx", name:"World Sound Starter Pack", type:"Audio", format:"Audio collection", tag:"SOUND", price:"FREE", tone:"audio", description:"A starter collection of ambient and interface sound placeholders." },
  { id:"logic-tools", name:"Gameplay Logic Helpers", type:"Tools", format:"Development tools", tag:"WORKFLOW", price:"FREE", tone:"tools", description:"Reusable workflow helpers for prototyping common gameplay interactions." },
];

export default function StorePage({ onOpenCharacters }: { onOpenCharacters: () => void }) {
  const [category, setCategory] = useState<Category>("All assets");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<(typeof assets)[number] | null>(null);
  const [tray, setTray] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const filtered = useMemo(() => assets.filter(asset => (category === "All assets" || asset.type === category) && (asset.name + " " + asset.type + " " + asset.description).toLowerCase().includes(query.toLowerCase().trim())), [category, query]);
  const addToTray = (id: string) => {
    setTray(current => current.includes(id) ? current : [...current, id]);
    setNotice("Added to your project staging tray. Project import connection is the next integration step.");
  };

  return <div className="store-page">
    <section className="store-promo">
      <img className="store-promo-image" src="https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1800&q=85" alt="Dramatic mountain landscape at dusk" />
      <div className="store-promo-shade" />
      <div className="store-promo-copy">
        <span className="store-kicker">THE NEXUS ASSET STORE</span>
        <h2>Build worlds.<br/><em>Make them yours.</em></h2>
        <p>Explore creative resources for characters, environments and game systems — all in one place.</p>
        <button className="store-cta" onClick={() => document.getElementById("store-catalogue")?.scrollIntoView({ behavior:"smooth", block:"start" })}>Explore the store <span>↗</span></button>
      </div>
      <div className="store-promo-caption"><span>CURATED FOR GAME CREATORS</span><b>01 / DISCOVER</b></div>
    </section>

    <div className="store-toolbar">
      <div><span className="store-kicker">NEXUS MARKETPLACE</span><h2>Find your next building block.</h2><p>Browse resources to help bring your game ideas to life.</p></div>
      <div className="store-search-wrap"><span>⌕</span><input aria-label="Search store assets" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search assets, packs, templates..." /></div>
    </div>

    <div className="store-category-strip" aria-label="Store categories">
      {categories.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
    </div>

    <section id="store-catalogue" className="store-catalogue">
      <div className="store-section-heading"><div><span className="store-kicker">THE CATALOGUE</span><h3>{category === "All assets" ? "Explore resources" : category}</h3></div><span className="store-result-count">{filtered.length} RESOURCES</span></div>
      {filtered.length ? <div className="store-grid">{filtered.map((asset, index) => <article className="store-card" key={asset.id}>
        <div className={`store-card-art art-${asset.tone}`}><span className="store-art-orbit" /><span className="store-art-symbol">{["◇","♙","♧","▦","✧","➤","⬡","♫","⌘"][index % 9]}</span><span className="store-card-tag">{asset.tag}</span><span className="store-card-format">{asset.format}</span></div>
        <div className="store-card-body"><div className="store-card-title-row"><h4>{asset.name}</h4><span className="store-free">{asset.price}</span></div><p>{asset.description}</p><div className="store-card-footer"><span>{asset.type}</span><button onClick={() => setSelected(asset)}>View details <span>↗</span></button></div></div>
      </article>)}</div> : <div className="store-empty"><b>No resources found</b><span>Try another search or choose a different category.</span><button onClick={() => { setQuery(""); setCategory("All assets"); }}>Clear filters</button></div>}
    </section>

    <section className="store-bottom-callout"><div><span className="store-kicker">YOUR CREATOR WORKSPACE</span><h3>Looking for your character collection?</h3><p>Open your existing character library and continue working with your saved character resources.</p></div><button onClick={onOpenCharacters}>Open Character Library ↗</button></section>

    {tray.length > 0 && <div className="store-tray"><span><b>{tray.length}</b> {tray.length === 1 ? "resource" : "resources"} in staging tray</span><button onClick={() => setNotice("Your staging tray is ready. Direct project importing will be connected in a later integration step.")}>Review tray ↗</button></div>}
    {notice && <div className="store-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}

    {selected && <div className="store-modal-backdrop" role="presentation" onClick={() => setSelected(null)}><section className="store-detail-modal" role="dialog" aria-modal="true" aria-labelledby="store-detail-title" onClick={event => event.stopPropagation()}><button className="store-modal-close" onClick={() => setSelected(null)} aria-label="Close details">×</button><span className="store-kicker">{selected.tag}</span><h3 id="store-detail-title">{selected.name}</h3><p>{selected.description}</p><dl><div><dt>Category</dt><dd>{selected.type}</dd></div><div><dt>Resource type</dt><dd>{selected.format}</dd></div><div><dt>Price</dt><dd>{selected.price}</dd></div></dl><button className="store-cta" onClick={() => { addToTray(selected.id); setSelected(null); }}>Add to staging tray ↗</button><small>Preview catalogue entry. Real downloadable files and project import are not connected yet.</small></section></div>}
  </div>;
}
