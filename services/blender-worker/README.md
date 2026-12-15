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

## GitHub-hosted cloud renderer (Free-friendly fallback)

The repository includes `.github/workflows/blender-render.yml`, which runs on a five-minute schedule and can also be started manually from the Actions tab. It installs Blender on a temporary GitHub-hosted Linux runner, processes queued jobs for a bounded window, and exits. This avoids trying to run Blender inside the 256 MB BasicDeploy storage gateway.

The renderer reuses the existing `BASICDEPLOY_ASSET_GATEWAY_TOKEN` repository secret. Both workflows derive a separate domain-scoped SHA-256 worker credential from it; the deployment workflow stores that derived value as a Cloudflare Worker secret, while the scheduled renderer derives the same value at runtime. No additional credential needs to be added. Never put either token in source code, logs, or the phone UI.

The hosted runner is ephemeral and schedule-based, not a permanently running GPU service. It is suitable for the current low-volume Phase 1 prop workflow; heavier scenes may need a dedicated compute host.

## Batch publishing through Cloudflare Pages

The hosted runner cannot always call the Cloudflare Worker or BasicDeploy public gateway directly because Cloudflare may reject shared runner egress IPs. For fixed production batches, NEXUS therefore renders Blender assets on the hosted runner, commits the generated binaries into `public/store-assets`, then deploys the built static files with Wrangler from the same workflow. The Store catalogue serves those published GLB/OBJ files through the existing static asset binding.

The first plan is `batch-plans/01_gold_coin.json`. The scene renderer supports safe primitive parts plus bounded embossed text for coin crests. New plan files can be added to this folder and the batch workflow will render them when the Cloudflare deployment workflow completes successfully.
