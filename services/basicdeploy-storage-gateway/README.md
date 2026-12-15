# NEXUS BasicDeploy S3 gateway

Small authenticated object-storage bridge for the NEXUS Cloudflare Worker. It uses the S3-compatible MinIO bucket and credentials injected by BasicDeploy; the credentials never leave this container.

## Environment

BasicDeploy automatically injects `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, and `S3_BUCKET`. Add `NEXUS_STORAGE_GATEWAY_TOKEN` as a long random secret. The service listens on `0.0.0.0:8080`.

## Routes

- `GET /health` — basic health check (no credentials disclosed).
- `PUT /objects/{key}` — authenticated upload, max 26 MiB.
- `GET /objects/{key}` — authenticated download.
- `HEAD /objects/{key}` — authenticated existence check.
- `DELETE /objects/{key}` — authenticated deletion.

Every object route requires `Authorization: Bearer <NEXUS_STORAGE_GATEWAY_TOKEN>`. Keys are path-segment decoded and traversal/control characters are rejected. No bucket listing or arbitrary S3 operation is exposed.

## Deploy

Install dependencies with `npm install --omit=dev`, then run `npm start`. Keep the container on the Free plan; it can sleep when idle and wakes on the next request. This is an object-storage bridge only, **not** the Blender compute worker.

## Restricted Blender worker relay

The gateway also exposes a fixed-route authenticated relay for the two internal Blender job operations. It accepts only POST requests to the claim and complete paths, checks the existing gateway bearer token, and forwards them to the fixed NEXUS Worker origin using a domain-separated derived credential. It is not a general-purpose URL proxy. This relay allows hosted runners to reach NEXUS even when Cloudflare blocks their shared egress IP ranges.
