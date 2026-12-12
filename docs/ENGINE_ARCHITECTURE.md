# Nexus Build engine architecture

Nexus Build is a studio that sits **on top of real game engines**. It does not try to be an engine itself.

## The hybrid model

| Layer | Engine | Job |
| --- | --- | --- |
| Editor preview | Three.js (browser) | Instant feedback while editing: orbit, gizmos, placing objects. Never ships in a finished game. |
| Game runtime | **Godot 4** | The real engine. Physics, rendering, input, 2D and 3D, export to web, Android, iOS and desktop. |
| Source of truth | **Nexus Scene Document** | Engine-neutral JSON both sides read. Neither engine owns the project. |

```
 Prompt ──> AI Director ──> Blueprint ──┐
                                        ├──> Nexus Scene Document ──┬──> Three.js editor (preview)
 World generator / Editor / Asset store ┘                           └──> Godot exporter ──> Godot project ──> web / mobile / desktop
```

Why Godot: open source and free, strong 2D and 3D, tiny web exports, and its project files are plain text (`.tscn`, `.gd`), so Nexus can generate them directly with no engine running on a server. That fits a zero-budget setup.

## What exists today (0.2)

- `src/lib/engine/sceneDocument.ts`: the Nexus Scene Document schema, validation, and `fromEditorScene()` which converts the World Editor's objects into it.
- `src/lib/engine/godotExport.ts`: turns a scene document into a Godot 4.3+ project (`project.godot`, `main.tscn`, `player.gd`, lighting, ground, walkable player, follow camera).
- `src/lib/engine/zip.ts`: dependency-free ZIP writer so the browser downloads the project.
- World Editor: **Godot (beta)** button downloads the project.
- `npm run test:export` checks the exported files (resource ids, node tree, rotation maths, ZIP). CI runs it.

### Not done yet (honest list)

- The exporter has been checked structurally and mathematically, **not yet opened in Godot itself**. Open the first export in Godot 4.3+ and report anything that looks off.
- Collision is a box per object; round shapes are approximated.
- Only primitive shapes export. Imported 3D models (glTF), textures, rigs and animation are next.
- No gameplay systems yet: the blueprint's mechanics, missions and NPC behaviour are not translated to scripts.
- 2D Studio has its own scene format and is not exported.

## Roadmap on this architecture

1. **Verify in Godot.** Open exports, fix any engine-side surprises, add a screenshot test using Godot headless in CI.
2. **Assets as packs.** The store ships *asset packs*: a manifest plus glTF/PNG/audio files in R2. The scene document references packs by id; the exporter copies the files into the Godot project and emits `ext_resource` entries. This is what turns the 900 catalogue templates into real, usable content.
3. **Components.** Add a `components` list to entities (`npc`, `pickup`, `door`, `spawner`, `mission-trigger`). Each component maps to a small GDScript template. The AI Director's blueprint mechanics become component assignments.
4. **Runtime play in the browser.** Export the Godot Web build and embed it, so "Play" in Nexus runs the real engine rather than the Three.js preview.
5. **2D path.** A 2D scene document (sprites, tilemaps, 2D physics) exporting to Godot 2D scenes.
6. **Store.** Browse, install and version asset packs per project, with creator uploads and licensing metadata.

## Rules for contributors

- New features go into the scene document first, then both consumers. Nothing engine-specific in the document.
- Anything the exporter cannot represent must be reported to the user, never silently dropped.
- Label status honestly in the UI: active, experimental or planned.
