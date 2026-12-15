import { useState } from "react";
import ProjectManager from "./components/ProjectManager";
import SceneEditor from "./components/SceneEditor";
import ToolchainStudio from "./components/ToolchainStudio";
import TwoDStudio from "./components/TwoDStudio";
import GameplayStudio from "./components/GameplayStudio";
import CoreFoundationStudio from "./components/CoreFoundationStudio";
import NPCLibrary from "./components/NPCLibrary";
import StoreStudio, { type IncomingScene } from "./components/StoreStudio";
import PopulationLibrary from "./components/PopulationLibrary";
import PageErrorBoundary from "./components/PageErrorBoundary";
import type { Project } from "./api";
import type { PopulationNpc } from "./lib/npcPopulation";

type Page = "home" | "director" | "projects" | "world" | "npcs" | "library" | "store" | "gameplay" | "tools" | "2d";

const navigation: { id: Page; label: string; icon: string; group: string }[] = [
  { id: "home", label: "Overview", icon: "⌂", group: "Workspace" },
  { id: "director", label: "AI Director", icon: "✦", group: "Workspace" },
  { id: "projects", label: "My Projects", icon: "▦", group: "Workspace" },
  { id: "world", label: "World Editor", icon: "◇", group: "Create" },
  { id: "npcs", label: "Character Studio", icon: "♙", group: "Create" },
  { id: "library", label: "Character Library", icon: "▤", group: "Create" },
  { id: "store", label: "Store & AI Composer", icon: "◈", group: "Create" },
  { id: "gameplay", label: "Gameplay", icon: "▶", group: "Create" },
  { id: "tools", label: "Toolchain", icon: "⌘", group: "Create" },
  { id: "2d", label: "2D Studio", icon: "▧", group: "Create" },
];

const pageMeta: Record<Page, { title: string; subtitle: string; eyebrow: string }> = {
  home: { title: "Your creative workspace", subtitle: "Pick up where you left off and jump into any part of your game.", eyebrow: "NEXUS BUILD STUDIO" },
  director: { title: "AI Game Director", subtitle: "Describe the experience you want to create and shape its game plan.", eyebrow: "IDEA TO GAME PLAN" },
  projects: { title: "Your projects", subtitle: "Create, reopen and manage your saved game projects.", eyebrow: "PROJECT WORKSPACE" },
  world: { title: "World Editor", subtitle: "Build your environment, place objects and shape the world in 3D.", eyebrow: "SCENE DESIGN" },
  npcs: { title: "Character Studio", subtitle: "Create and customise original humanoid, animal, creature, robot and fantasy character designs.", eyebrow: "UNIVERSAL CHARACTER WORKSHOP" },
  library: { title: "Character Library", subtitle: "Explore an expandable library of character families, species, templates and hybrid visual styles.", eyebrow: "EXPANDABLE CHARACTER DATABASE" },
  store: { title: "Store & AI Composer", subtitle: "Browse everything a game needs, edit it, or describe a game and let the AI build it from the store.", eyebrow: "ASSETS, AI AND PLAY" },
  gameplay: { title: "Gameplay Lab", subtitle: "Playtest your world, tune missions and manage resident behaviour.", eyebrow: "RUNTIME & SIMULATION" },
  tools: { title: "Production Toolchain", subtitle: "Manage assets, scripts, visual logic and connected creator tools.", eyebrow: "CREATOR UTILITIES" },
  "2d": { title: "2D Game Studio", subtitle: "Design a 2D scene, arrange game objects and test a simple playable prototype.", eyebrow: "2D GAME CREATION" },
};

const starterPrompts = [
  "Build a lively Lagos street with danfo buses and market stalls",
  "Create a fantasy island with a village, forest and hidden temple",
  "Make a neon racing game with checkpoints and drifting",
];

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [prompt, setPrompt] = useState("");
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [selectedNpc, setSelectedNpc] = useState<PopulationNpc | null>(null);
  const [incoming, setIncoming] = useState<IncomingScene | null>(null);
  const [seed, setSeed] = useState<{ id: number; prompt: string } | null>(null);
  const [playTick, setPlayTick] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const go = (next: Page) => { setPage(next); setMoreOpen(false); };
  const compose = () => { if (prompt.trim().length < 8) return; setSeed({ id: Date.now(), prompt: prompt.trim() }); go("store"); };
  const play = () => { if (page !== "world") go("world"); setPlayTick(n => n + 1); };
  const meta = pageMeta[page];

  const renderPage = () => {
    if (page === "home") {
      return <div className="launch">
        <section className="launch-hero">
          <h2>What game do you want to make?</h2>
          <p>Describe it in your own words. The composer picks items from the store, edits them to fit, and builds a scene you can play straight away.</p>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="A busy Lagos street with danfo buses, market stalls and coins to collect" rows={3} aria-label="Describe your game"/>
          <div className="launch-row">
            <div className="launch-chips">{starterPrompts.map(s => <button key={s} onClick={() => setPrompt(s)}>{s}</button>)}</div>
            <button className="build-btn launch-go" onClick={compose} disabled={prompt.trim().length < 8}>Compose game</button>
          </div>
        </section>
        <ol className="pipeline" aria-label="How a game gets made">
          <li className="on"><b>Describe</b><small>Say what you want</small></li>
          <li className="on"><b>Compose</b><small>AI picks and edits store items</small></li>
          <li className="on"><b>Edit</b><small>Move, recolour, resize in 3D</small></li>
          <li className="on"><b>Play</b><small>Runs in the app now</small></li>
          <li><b>Export</b><small>Godot project (beta), Android app soon</small></li>
        </ol>
        <div className="launch-tiles">
          <button onClick={() => go("store")}><span>◈</span><b>Store</b><small>345 items: buildings, vehicles, characters and more</small></button>
          <button onClick={() => go("world")}><span>◇</span><b>World Editor</b><small>Shape the scene in 3D, then press Play</small></button>
          <button onClick={() => go("npcs")}><span>♙</span><b>Character Studio</b><small>Design people, animals, creatures and robots</small></button>
          <button onClick={() => go("director")}><span>✦</span><b>AI Director</b><small>Turn an idea into a full game plan</small></button>
          <button onClick={() => go("gameplay")}><span>▶</span><b>Gameplay Lab</b><small>Test missions and resident behaviour</small></button>
          <button onClick={() => go("projects")}><span>▦</span><b>Projects</b><small>{currentProject ? `Open: ${currentProject.name}` : "Create or reopen a saved game"}</small></button>
        </div>
      </div>;
    }
    if (page === "director") return <CoreFoundationStudio onProjectCreated={setCurrentProject}/>;
    if (page === "projects") return <ProjectManager prompt={prompt} onLoadPrompt={value => { setPrompt(value); setPage("director"); }} onSelectProject={setCurrentProject}/>;
    if (page === "world") return <SceneEditor project={currentProject} onProjectUpdated={setCurrentProject} incoming={incoming} playSignal={playTick}/>;
    if (page === "store") return <StoreStudio seed={seed} onOpenInEditor={scene => { setIncoming(scene); go("world"); }}/>;
    if (page === "npcs") return <NPCLibrary selectedNpc={selectedNpc} onBack={() => setPage("library")}/>;
    if (page === "library") return <PopulationLibrary onPreview={npc => { setSelectedNpc(npc); setPage("npcs"); }}/>;
    if (page === "gameplay") return <GameplayStudio project={currentProject} onProjectUpdated={setCurrentProject}/>;
    if (page === "2d") return <TwoDStudio project={currentProject} onProjectUpdated={setCurrentProject}/>;
    return <ToolchainStudio project={currentProject}/>;
  };

  const groups = ["Workspace", "Create"];
  const tabs: { id: Page | "play" | "more"; label: string; icon: string }[] = [
    { id: "home", label: "Home", icon: "⌂" },
    { id: "store", label: "Store", icon: "◈" },
    { id: "play", label: "Play", icon: "▶" },
    { id: "world", label: "World", icon: "◇" },
    { id: "more", label: "More", icon: "⋯" },
  ];
  return <main className="shell">
    <aside className="sidebar">
      <button className="brand brand-button" onClick={() => go("home")} aria-label="Nexus Build home"><div className="brand-mark">N</div><div><b>Nexus</b><small>Build studio</small></div></button>
      <nav className="primary-nav" aria-label="Main navigation">
        {groups.map(g => <div className="nav-group" key={g}>
          <div className="workspace-label">{g}</div>
          {navigation.filter(n => n.group === g).map(item => <button key={item.id} className={`nav ${page === item.id ? "active" : ""}`} onClick={() => go(item.id)} aria-current={page === item.id ? "page" : undefined}><span className="nav-icon">{item.icon}</span><span>{item.label}</span></button>)}
        </div>)}
      </nav>
      <div className="side-bottom"><div className="plan"><span className="plan-icon">✦</span><div><b>Early access</b><small>Godot export is in beta</small></div></div></div>
    </aside>
    <section className="main">
      <header className="topbar"><div className="breadcrumb"><span className="crumb">Nexus Build</span><span className="slash">/</span><b>{meta.title}</b></div><div className="top-actions"><span className="saved"><i/> Ready</span>{currentProject && <span className="current-project-chip">{currentProject.name}</span>}<button className="publish play-btn" onClick={play} title="Play the scene in the World Editor"><span aria-hidden>▶</span> Play</button></div></header>
      <div className="content page-content">
        <div className="page-heading"><div><h1>{meta.title}</h1><p>{meta.subtitle}</p></div></div>
        <PageErrorBoundary key={page}>{renderPage()}</PageErrorBoundary>
      </div>
    </section>
    <nav className="tabbar" aria-label="Quick navigation">
      {tabs.map(tab => <button key={tab.id} className={`tab ${tab.id === "play" ? "tab-play" : ""} ${tab.id === page || (tab.id === "more" && moreOpen) ? "active" : ""}`}
        onClick={() => tab.id === "play" ? play() : tab.id === "more" ? setMoreOpen(o => !o) : go(tab.id)}
        aria-current={tab.id === page ? "page" : undefined} aria-label={tab.label}><span className="tab-icon">{tab.icon}</span><span className="tab-label">{tab.label}</span></button>)}
    </nav>
    {moreOpen && <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}><div className="sheet" role="dialog" aria-label="All sections" onClick={e => e.stopPropagation()}>
      {navigation.map(item => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => go(item.id)}><span>{item.icon}</span>{item.label}</button>)}
    </div></div>}
  </main>;
}
