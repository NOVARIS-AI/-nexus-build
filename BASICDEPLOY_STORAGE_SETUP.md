# BasicDeploy S3 storage for NEXUS

NEXUS can use either Cloudflare R2 (if configured) or the BasicDeploy S3-compatible MinIO storage gateway. R2 remains the preferred provider when bound; BasicDeploy is the fallback.

## Architecture

- Cloudflare Worker keeps authentication, D1 metadata, job queue, and Store APIs.
- The BasicDeploy storage gateway runs as a small Node service and uses the S3 credentials injected into its container.
- The Worker sends authenticated object requests to the gateway. S3 credentials never enter Cloudflare or the browser.
- The gateway is storage-only. It is not the Blender renderer; the current 256 MB Free container is not a suitable Blender compute host.

## BasicDeploy gateway

The service lives in `services/basicdeploy-storage-gateway` and listens on `0.0.0.0:8080`. It uses `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, and `S3_BUCKET` from BasicDeploy, plus a separately generated `NEXUS_STORAGE_GATEWAY_TOKEN`.

Set the token as a private environment value in `/workspace/.bd_boot.sh` (do not commit it), then start the gateway from that boot script. The gateway supports only authenticated PUT, GET, HEAD, and DELETE for object keys; it does not expose bucket listing or arbitrary S3 commands. The container can auto-sleep on the Free plan; BasicDeploy runs `/workspace/.bd_boot.sh` on each wake.

## Cloudflare Worker configuration

Set the non-secret variable `BASICDEPLOY_ASSET_GATEWAY_URL` to the BasicDeploy container URL and add `BASICDEPLOY_ASSET_GATEWAY_TOKEN` as a Worker secret. Never put the token in Git, `wrangler.jsonc`, client-side code, or a public URL.

With both R2 and the gateway configured, the Worker prefers R2. Without R2, it uses BasicDeploy S3 and records `storage_backend='basicdeploy-s3'` in D1. Existing `r2` records remain readable.

## Verification

1. Check `GET /health` on the gateway.
2. From the Worker, upload a small test object and verify HEAD, GET, and DELETE.
3. Upload a test asset through the NEXUS API and confirm D1 metadata plus the downloaded bytes.
4. Only after storage verification, run a real Blender job and confirm GLB/OBJ/preview objects appear in the Store.

No actual Blender render should be reported complete until a suitable persistent Blender compute worker is deployed and tested.
