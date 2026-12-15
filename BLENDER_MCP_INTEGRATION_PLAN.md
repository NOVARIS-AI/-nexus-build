# NEXUS Blender MCP Integration Plan

Status: planned integration; not connected or advertised as available yet.

## Product goal

Let a user describe a 3D object, material, animation or scene in NEXUS. The NEXUS AI should plan the work, send approved operations to a Blender session, receive a render and exported files, then publish the result into the existing permanent Store and the user's My Library.

Blender is a creation backend. The NEXUS catalogue, preview engine, asset metadata, R2 storage and account library remain the stable product layer.

## Recommended integration shape

```text
NEXUS Create Studio (web/mobile)
        |
        v
NEXUS API: authenticated creation job + status
        |
        v
NEXUS Local Companion (user-controlled computer)
        |
        v
MCP client / policy gateway
        |
        v
Blender MCP server + Blender session
        |
        +--> preview render / screenshots
        +--> .blend project
        +--> GLB / GLTF / OBJ / textures
        |
        v
Local staging + validation + user approval
        |
        v
NEXUS upload API --> Cloudflare R2
        |
        v
D1 catalogue + permanent AssetPreviewEngine + My Library
```

A browser app or Cloudflare Worker cannot directly reach a user's localhost Blender process or launch a desktop Blender session. The companion is therefore the bridge. It should make outbound authenticated connections to NEXUS; do not expose Blender's local MCP/TCP port to the public internet.

## Integration phases

### B-MCP 0 — compatibility and security spike
- Confirm target Blender version, operating systems and MCP server protocol.
- Prototype against the Blender Lab MCP extension/server and compare typed-tool alternatives where appropriate.
- Document install, pairing, version checks, disconnect/reconnect and local-only operation.
- No production credentials or Store publishing in this phase.

### B-MCP 1 — local companion and pairing
- Add a small signed NEXUS Companion (desktop-first; Windows, macOS and Linux).
- Pair it with a NEXUS account using a short-lived one-time pairing code.
- Companion connects outbound over HTTPS/WebSocket and advertises only a safe capability manifest.
- Store no Blender credentials in browser local storage; support revoke/disconnect from NEXUS.

### B-MCP 2 — safe typed creation tools
- Start with typed, allowlisted operations: create primitive/mesh from validated parameters, transform, assign material, set camera/lights, inspect scene, render preview, save project and export supported formats.
- Do not expose unrestricted Python execution as a normal AI tool.
- Require explicit confirmation for destructive scene changes, file writes, external asset downloads and publish/upload.
- Restrict file paths to a dedicated staging directory; limit render time, memory, polygon count, output size and number of objects.
- Keep the Blender bridge local and authenticated. Never expose an unauthenticated socket to the internet.
- Treat MCP tool results and imported files as untrusted input; validate file type, size, extension, metadata and GLB structure before publication.

### B-MCP 3 — NEXUS AI creation workflow
- Convert prompts into a structured scene brief: objects, scale, style, materials, lighting, camera, animation and output targets.
- Show the plan and estimated work before running it.
- Execute one bounded stage at a time and stream status/progress to the UI.
- Return viewport screenshots and render previews for user review.
- Allow safe revisions without silently overwriting the previous project version.

### B-MCP 4 — Store publishing
- Export to a temporary staging folder first.
- Validate the GLB/GLTF/OBJ and required textures; generate thumbnails and preview renders.
- Show licence/provenance fields for any externally sourced asset or texture.
- Upload only after user approval; store binaries in R2 and metadata in D1.
- Create a versioned catalogue record and optionally save it to My Library.
- Use the existing AssetPreviewEngine and StoreAssetRecord contract; new asset formats should be data/metadata additions, not new Store pages.

### B-MCP 5 — batch production and templates
- Create reusable Blender scene templates for props, characters, environments, product renders and animation.
- Support resumable batches with per-asset validation and retry.
- Add quality checks for mesh scale, normals, missing textures, file size and render completeness.
- Add usage limits and clear status for jobs that require the user's computer to stay online.

## Key product constraints

- Blender must be installed and running on the user's computer for local live-session workflows.
- The phone-first NEXUS web app can submit and monitor jobs, but the actual Blender renderer runs on a paired desktop/laptop or a separately provisioned render machine.
- A cloud-render option can be explored later; it is not assumed to be free and should not be required for the first integration.
- A failed or timed-out tool call must not be blindly retried if it may already have changed the scene. Inspect job and scene state first.
- Do not claim a model is generated until the export exists, passes validation and is uploaded successfully.

## Acceptance criteria

1. User can pair and disconnect a local Blender companion safely.
2. NEXUS reports Blender availability and supported export formats accurately.
3. AI can create a basic object and scene using typed, bounded operations.
4. User sees a render preview before publishing.
5. Exported files pass validation and open in the NEXUS preview engine.
6. Publishing creates a D1 catalogue record and R2 objects; My Library persists across sessions.
7. A user can revoke the companion and no further jobs are accepted by it.

## Relationship to the current Store work

The current Store PR provides the permanent catalogue, D1 metadata, R2 file manifest, multi-format preview host and account-owned My Library foundation. Blender MCP is a separate creation phase that will publish into this foundation. It is not required to browse or download existing Store assets.
