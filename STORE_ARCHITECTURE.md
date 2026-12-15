# NEXUS Store Architecture

The Store is a permanent container. Content is data, not page-specific code.

## Runtime layers

1. **Store shell** — navigation, search, category filters, catalogue grid, detail drawer and My Library entry point.
2. **Asset registry** — records conform to `StoreAssetRecord` in `src/store/asset-types.ts`. A record carries identity, category, tags, formats, file URLs, preview URLs, licence and version.
3. **Preview engine** — `AssetPreviewEngine` is the single preview entry point. It selects a renderer by `kind`: 3D model, image/material, audio, video/animation, PDF/document, code or font. New renderers are added centrally, never per batch.
4. **Asset storage** — production file URLs are supplied by the storage layer (Cloudflare R2 is the intended binary store). The registry stores metadata and object keys/URLs, not large binary payloads.
5. **Library** — saved asset IDs are user-owned records; persistence belongs in the API/database layer, not component state.

## Adding future content

- Upload the original files to the asset bucket.
- Create one validated registry/API record per asset.
- Include the preview file or preview model URL.
- The existing catalogue and preview engine render it based on its metadata.

Adding assets must not require creating another page, viewer, or CSS theme.

## Current implementation boundary

The shared types, registry contract, preview dispatcher and format renderers are implemented. Batch 01 still uses its existing procedural Three.js model fallback until its real GLB/OBJ binaries are connected. Persistent Library and R2 upload/API wiring are separate backend integrations; this architecture does not pretend they are already live.
