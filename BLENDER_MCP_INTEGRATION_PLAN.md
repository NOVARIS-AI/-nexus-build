# NEXUS Blender Production Integration

Status: remote production pipeline scaffold implemented; cloud worker and R2 still require deployment/configuration before the first live render.

## Product commitment

The NEXUS AI is the art director and job operator. Blender is the actual production engine. The creator controls the workflow from a phone; no local Blender installation or laptop is required.

## Production architecture

```
Phone / NEXUS Store
      |
      v
NEXUS AI: asset brief + bounded scene plan
      |
      v
Cloudflare Worker + D1 job queue
      |
      | authenticated outbound polling
      v
Remote Blender worker (Docker, headless Blender)
      |
      +--> .blend source
      +--> GLB / OBJ exports
      +--> product preview render
      |
      v
NEXUS validation + Cloudflare R2
      |
      v
Existing D1 Store catalogue + AssetPreviewEngine + My Library
```

The remote worker makes outbound HTTPS requests. Blender is never exposed as a public TCP/MCP endpoint. This first production bridge uses a typed, allowlisted scene-plan protocol so it can operate safely in a headless cloud session. An MCP adapter can be attached to this same job interface later; it must not expose unrestricted Python execution.

## Implemented in this branch

- Owner-scoped D1 queue for production jobs.
- NEXUS AI scene-plan generation for production props.
- Authenticated worker claim/completion endpoints.
- Dockerized remote Blender worker and headless Blender scene exporter.
- Real `.blend`, GLB, OBJ and PNG outputs from Blender.
- Phone-first production controls inside the existing Store.
- GLB/OBJ publishing into the existing Store/R2 catalogue after successful worker completion.
- Explicit failure when the worker or R2 is not configured; no fake generated assets.

## First production item

Phase 1 starts with **Gold Coin**. The AI defines the coin's geometry and materials; Blender creates the actual mesh, applies bevels and weighted normals, sets up studio lighting, renders a preview and exports the files. The remaining Phase 1 assets stay in their existing order.

## Required one-time cloud setup

1. Enable a Cloudflare R2 bucket and bind it to the Worker as `ASSET_BUCKET`.
2. Set a high-entropy `BLENDER_WORKER_TOKEN` secret on the Cloudflare Worker.
3. Deploy `services/blender-worker` as a persistent Docker worker and set `NEXUS_API_URL` and the same token.
4. Confirm the worker claim loop, then submit the first Gold Coin production job.

Cloudflare Worker and R2 configuration are not changed by this repository commit. No deployment is claimed until the worker host and Cloudflare settings are configured and a real Blender render has been validated.
