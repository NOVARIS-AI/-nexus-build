# NEXUS remote Blender production worker

This container runs Blender headlessly on a cloud machine. The NEXUS phone UI and Cloudflare Worker enqueue and monitor jobs; the worker claims jobs, opens Blender, builds the approved declarative scene plan, and returns real Blender exports.

## Deploy

Deploy this directory as a Docker service on a host that supports persistent background workers. Set:

- `NEXUS_API_URL=https://nexus-build.schoolershubit5.workers.dev`
- `BLENDER_WORKER_TOKEN` — same high-entropy secret configured on the Cloudflare Worker
- Optional `POLL_SECONDS=5`

Do not expose the worker's internal API publicly. It only makes outbound HTTPS requests to NEXUS. The service needs enough memory and CPU for Blender; free tiers may sleep, impose CPU limits, or prohibit long-running workers. Do not assume unlimited free rendering.

## Current scope

The worker accepts only a bounded JSON scene plan (primitive allowlist, 3–30 parts, clamped dimensions). It does not execute user-provided Python, download arbitrary files, or expose Blender's Python console over the network. It produces a real `.blend`, `.glb`, `.obj`, and preview PNG. NEXUS publishes GLB/OBJ to its existing Store only when R2 is configured.

The first production brief is the Phase 1 Gold Coin. The AI supplies its scene plan; Blender performs the actual modeling, material setup, lighting, rendering, and exports.
