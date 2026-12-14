import { useEffect, useMemo, useState } from "react";
import PlayView from "./PlayView";
import { downloadGodotProject } from "../lib/engine/download";
import { fromEditorScene, type Behavior, type NexusSceneDocument } from "../lib/engine/sceneDocument";
import { buildScene, deriveItem, placeSingle, planLocally, validateComposePlan, type ComposePlan, type ComposeResult } from "../lib/store/compose";
import { categoryCounts, searchStore, starterLibrary } from "../lib/store/library";
import { thumbnail } from "../lib/store/thumbnail";
import { STORE_CATEGORIES, type StoreCategory, type StoreItem } from "../lib/store/types";
import { loadUserItems, saveUserItems, upsertUserItems } from "../lib/store/userItems";
import type { SceneObject, WorldPlan } from "../lib/worldGeneration";

export type IncomingScene = { id: number; mode: "replace" | "append"; title: string; objects: SceneObject[]; plan?: WorldPlan | null };
type Props = { onOpenInEditor: (scene: IncomingScene) => void; seed?: { id: number; prompt: string } | null };

const PAGE = 24;
const EXAMPLES = [
  "A busy Lagos street with danfo buses, market stalls and traders at night",
  "A fantasy castle with 3 red dragons, a giant wizard and gems to collect",
  "Forest camp with deer and wolves. Collect the gems and reach the flag",
];

function Thumb({ item }: { item: StoreItem }) {
  const [src, setSrc] = useState("");
  useEffect(() => { setSrc(thumbnail(item)); }, [item]);
  return src ? <img className="store-thumb" src={src} alt="" width={176} height={132}/> : <div className="store-thumb store-thumb-empty">{item.parts.length} shapes</div>;
}

export default function StoreStudio({ onOpenInEditor, seed }: Props) {
  const starter = useMemo(() => starterLibrary(), []);
  const [mine, setMine] = useState<StoreItem[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<StoreCategory | "all" | "mine">("all");
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<StoreItem | null>(null);
  const [tint, setTint] = useState("");
  const [scale, setScale] = useState(1);
  const [behavior, setBehavior] = useState<"item" | Behavior | "none">("item");
  const [note, setNote] = useState("");

  const [prompt, setPrompt] = useState(EXAMPLES[0]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Describe a game or scene. The AI picks items from the store, edits them, and invents anything that is missing.");
  const [result, setResult] = useState<ComposeResult | null>(null);
  const [source, setSource] = useState("");
  const [playDoc, setPlayDoc] = useState<NexusSceneDocument | null>(null);
  useEffect(() => { if (seed?.prompt) setPrompt(seed.prompt); }, [seed?.id]);

  useEffect(() => { setMine(loadUserItems()); }, []);
  const all = useMemo(() => [...mine, ...starter], [mine, starter]);
  const counts = useMemo(() => categoryCounts(all), [all]);
  const list = useMemo(() => {
    const pool = category === "mine" ? mine : all;
    return searchStore(pool, query, { category: category === "mine" ? "all" : category });
  }, [all, mine, query, category]);
  useEffect(() => setShown(PAGE), [query, category]);

  const pick = (item: StoreItem) => { setSelected(item); setTint(""); setScale(1); setBehavior("item"); setNote(""); };
  const edited = useMemo(() => {
    if (!selected) return null;
    const edit = { ...(tint ? { tint } : {}), ...(scale !== 1 ? { scale } : {}), ...(behavior !== "item" ? { behavior } : {}) };
    return Object.keys(edit).length ? deriveItem(selected, edit, "user") : selected;
  }, [selected, tint, scale, behavior]);

  const persist = (items: StoreItem[]) => { const next = upsertUserItems(mine, items); setMine(next); if (!saveUserItems(next)) setNote("Could not save to this browser's storage."); };

  const compose = async () => {
    if (prompt.trim().length < 8 || busy) return;
    setBusy(true); setResult(null); setStatus("Choosing items from the store…");
    let plan: ComposePlan | null = null, src = "local";
    let notes: string[] = [];
    try {
      const response = await fetch("/api/store/compose", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ description: prompt.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Compose failed.");
      const checked = validateComposePlan(data.plan, all);
      if (!checked.plan) throw new Error("The plan could not be used.");
      plan = checked.plan; src = data.source === "workers-ai" ? "AI" : "local"; notes = checked.notes;
    } catch {
      // Not signed in, offline, or AI unavailable: the built-in planner still works.
    }
    if (!plan) { const local = planLocally(prompt.trim(), all); plan = local.plan; notes = local.notes; src = "local"; }
    const built = buildScene(plan, all);
    if (built.created.length) persist(built.created);
    setResult({ ...built, notes: [...notes, ...built.notes] }); setSource(src);
    setStatus((src === "AI" ? "AI composed" : "Composed from the store (built-in planner)") + " · " + built.objects.length + " shapes · " + built.used.reduce((n, u) => n + u.count, 0) + " objects");
    setBusy(false);
  };
  const docFor = (r: ComposeResult) => fromEditorScene({ title: r.title, objects: r.objects, plan: r.plan });
  const open = (r: ComposeResult) => onOpenInEditor({ id: Date.now(), mode: "replace", title: r.title, objects: r.objects, plan: r.plan });

  return <section className="store">
    {playDoc && <PlayView doc={playDoc} onClose={() => setPlayDoc(null)}/>}

    <div className="store-compose">
      <div><span className="eyebrow">AI composer</span><h2>Describe it. Get a playable game.</h2><p>The composer picks from {starter.length}+ store items, recolours and resizes them to fit, and invents new ones when nothing matches.</p></div>
      <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={3} maxLength={1500} aria-label="Describe your game" placeholder="Describe your game or scene…"/>
      <div className="store-examples">{EXAMPLES.map(x => <button key={x} onClick={() => setPrompt(x)}>{x.length > 48 ? x.slice(0, 46) + "…" : x}</button>)}</div>
      <div className="store-compose-foot"><span className="store-status"><i className={busy ? "pulse" : result ? "good" : "idle"}/>{status}</span><button className="build-btn" onClick={() => void compose()} disabled={busy || prompt.trim().length < 8}>{busy ? "Composing…" : "✦ Compose game"}</button></div>
      {result && <div className="store-result">
        <div className="store-result-head"><b>{result.title}</b><small>{source === "AI" ? "AI plan" : "built-in planner"}</small></div>
        <ul>{result.used.map(u => <li key={u.item.id}><b>{u.count}×</b> {u.item.name}{u.edited && <em> edited</em>}</li>)}{result.created.map(c => <li key={c.id}><b>new</b> {c.name}<em> created by AI, saved to My items</em></li>)}</ul>
        {result.notes.length > 0 && <p className="store-notes">{[...new Set(result.notes)].join(" · ")}</p>}
        <div className="store-result-actions">
          <button className="build-btn play-go" onClick={() => setPlayDoc(docFor(result))}>▶ Play now</button>
          <button className="store-btn" onClick={() => open(result)}>Open in World Editor</button>
          <button className="store-btn" onClick={() => downloadGodotProject(docFor(result))} title="Godot 4.3+ project (experimental)">⬇ Godot project</button>
        </div>
      </div>}
    </div>

    <div className="store-browse">
      <div className="store-toolbar">
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={"Search " + all.length + " items: danfo, wizard, coin, castle…"} aria-label="Search the store"/>
        <div className="store-chips">
          <button className={category === "all" ? "chip-active" : ""} onClick={() => setCategory("all")}>All <small>{all.length}</small></button>
          {mine.length > 0 && <button className={category === "mine" ? "chip-active" : ""} onClick={() => setCategory("mine")}>My items <small>{mine.length}</small></button>}
          {STORE_CATEGORIES.map(c => <button key={c.id} className={category === c.id ? "chip-active" : ""} onClick={() => setCategory(c.id)}>{c.label} <small>{counts[c.id] ?? 0}</small></button>)}
        </div>
      </div>
      <div className="store-layout">
        <div>
          <div className="store-grid">{list.slice(0, shown).map(item => <button key={item.id} className={"store-card" + (selected?.id === item.id ? " store-card-active" : "")} onClick={() => pick(item)}>
            <Thumb item={item}/><b>{item.name}</b><small>{item.category}{item.behavior ? " · " + item.behavior : ""}{item.source !== "starter" ? " · " + item.source : ""}</small>
          </button>)}</div>
          {!list.length && <p className="store-empty">Nothing matches “{query}”. Try the composer above: it can invent a new item for you.</p>}
          {shown < list.length && <button className="store-btn store-more" onClick={() => setShown(n => n + PAGE)}>Show more ({list.length - shown} left)</button>}
        </div>
        <aside className="store-detail">{edited && selected ? <>
          <Thumb item={edited}/>
          <h3>{edited.name}</h3>
          <p>{edited.description}</p>
          <small>{edited.parts.length} shapes · {edited.size.w.toFixed(1)} × {edited.size.h.toFixed(1)} × {edited.size.d.toFixed(1)} units · {edited.license}</small>
          <div className="store-tags">{edited.tags.slice(0, 8).map(t => <span key={t}>{t}</span>)}</div>
          <label>Main colour<span><input type="color" value={tint || "#808080"} onChange={e => setTint(e.target.value)}/>{tint && <button className="store-btn" onClick={() => setTint("")}>reset</button>}</span></label>
          <label>Size ×{scale.toFixed(1)}<input type="range" min={0.4} max={3} step={0.1} value={scale} onChange={e => setScale(Number(e.target.value))}/></label>
          <label>Behaviour<select value={behavior} onChange={e => setBehavior(e.target.value as typeof behavior)}>
            <option value="item">As designed{selected.behavior ? " (" + selected.behavior + ")" : " (none)"}</option><option value="none">None (solid scenery)</option><option value="wander">Wanders around</option><option value="collectible">Collectible</option><option value="goal">Goal / exit</option></select></label>
          <div className="store-result-actions">
            <button className="build-btn" onClick={() => onOpenInEditor({ id: Date.now(), mode: "append", title: edited.name, objects: placeSingle(edited, [(Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8]) })}>Add to scene</button>
            <button className="store-btn" onClick={() => { persist([{ ...edited, id: edited === selected ? selected.id : edited.id }]); setNote("Saved to My items."); }} disabled={edited === selected}>Save to My items</button>
          </div>
          {note && <small className="store-note">{note}</small>}
        </> : <p className="store-empty">Pick an item to preview it, recolour it, resize it or change what it does.</p>}</aside>
      </div>
    </div>
  </section>;
}
