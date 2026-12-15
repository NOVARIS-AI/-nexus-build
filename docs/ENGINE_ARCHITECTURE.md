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

## What exists today (0.3)

### The store
Every game ingredient is a **store item**: a list of simple shapes plus an optional behaviour (`wander`, `collectible`, `goal`). Because an item is plain data, it renders in the editor, plays in the in-app engine, exports to Godot, and the AI can read, recolour, resize and invent items with no conversion step.

- `src/lib/store/generators.ts` builds the starter library from code: buildings, plants, vehicles (including danfo, keke and okada), characters in several roles and skin tones, animals, creatures, robots, props, terrain and roads, collectibles, weapons and gameplay pieces. Deterministic, free to host, instantly available. These are low-poly assemblies, not production art. Imported glTF models will sit beside them.
- `src/lib/store/library.ts`: ranked search with synonyms.
- "My items" (edited and AI-created items) are kept in the browser for now; cloud sync through the asset catalogue is next.

### The AI composer
`src/lib/store/compose.ts` turns a description into a **plan** (which items, edits, new items, zones) and a plan into a scene.
- Worker route `POST /api/store/compose` shows the model the relevant slice of the store and asks for a JSON plan. Every plan is validated and clamped (`validateComposePlan`, `sanitizeParts`) before use, so a bad model answer cannot break the editor.
- If AI is unavailable (not signed in, offline, no binding) the built-in planner in the same file composes from keywords, colours, sizes and counts ("3 red dragons", "a giant wizard").
- The layout engine places roads, roadside buildings, vehicles on lanes, scatter, ring and edge zones without overlaps, and is seeded so the same plan gives the same scene.

### Ways to play and ship
| Path | Status | Notes |
| --- | --- | --- |
| **Play in Nexus** (own engine) | working | `src/lib/play/sim.ts` holds the rules (movement, collision, wandering, collecting, goal). `PlayView` renders it with Three.js and has touch controls for phones. |
| **Godot project (zip)** | experimental | Same scene document, including behaviours, HUD and scripts. Checked structurally, not yet opened in Godot. |
| **Android APK** | not built | Plan: wrap the web app with Capacitor and build the APK in GitHub Actions (needs the Android SDK, which a free runner has). |

Godot is a desktop editor, so a button cannot "redirect" into it. The honest options are: play inside Nexus, or download a project Godot opens and exports.

### Tests
`npm test` runs the export checks and the store checks: library validity, search, composing four sample scenes, Godot export of behaviours, and the game rules (landing, walls, curbs, coins, goal, wandering).

### Not done yet (honest list)
- Godot output has not been opened in Godot itself. Treat the first export as a test.
- The Play and Store screens need a browser check; their logic is tested but the rendering code is only typechecked.
- Items are shapes. No imported models, textures, audio, UI kits or script packs in the store yet.
- Collision is a box per shape; wandering characters do not block the player.
- The AI composer has been tested on its validation and fallback paths, not against the live model.
- 2D Studio has its own scene format and is not part of this pipeline.

## Roadmap on this architecture

1. **Verify in browser and in Godot.** Fix whatever the first real runs show.
2. **Asset packs.** glTF, PNG and audio packs in R2 referenced from items; the exporters copy files into the project. Turns the 900 character templates into real content.
3. **More behaviours.** Patrol paths, doors, enemies that chase, health, dialogue. Each is a small rule in `sim.ts` plus a GDScript template.
4. **APK build** via Capacitor and GitHub Actions.
5. **Cloud store.** Creator uploads, versions, licences, sharing.
6. **2D path** on the same store model.

## Rules for contributors

- New features go into the scene document first, then every consumer (editor, player, Godot). Nothing engine-specific in the document.
- Anything an exporter cannot represent must be reported to the user, never silently dropped.
- Never trust AI output: validate and clamp before it touches a scene.
- Label status honestly in the UI: active, experimental or planned.
