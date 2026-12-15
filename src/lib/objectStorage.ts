export interface ObjectStorageEnv {
  ASSET_BUCKET?: {
    put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream<Uint8Array>; httpMetadata?: { contentType?: string } } | null>;
    head(key: string): Promise<{ httpMetadata?: { contentType?: string } } | null>;
    delete(key: string): Promise<void>;
  };
  BASICDEPLOY_ASSET_GATEWAY_URL?: string;
  BASICDEPLOY_ASSET_GATEWAY_TOKEN?: string;
}

function gatewayUrl(env: ObjectStorageEnv, key: string): string {
  const base = env.BASICDEPLOY_ASSET_GATEWAY_URL?.trim().replace(/\/$/, "");
  if (!base) throw new Error("Object storage is not configured.");
  return base + "/objects/" + key.split("/").map(encodeURIComponent).join("/");
}

function gatewayHeaders(env: ObjectStorageEnv, extra?: Record<string, string>): Headers {
  const token = env.BASICDEPLOY_ASSET_GATEWAY_TOKEN;
  if (!token) throw new Error("BasicDeploy storage gateway token is not configured.");
  const headers = new Headers(extra);
  headers.set("authorization", "Bearer " + token);
  return headers;
}

export function storageAvailable(env: ObjectStorageEnv): boolean {
  return Boolean(env.ASSET_BUCKET || (env.BASICDEPLOY_ASSET_GATEWAY_URL && env.BASICDEPLOY_ASSET_GATEWAY_TOKEN));
}

export function storageProvider(env: ObjectStorageEnv): "r2" | "basicdeploy-s3" {
  return env.ASSET_BUCKET ? "r2" : "basicdeploy-s3";
}

export async function putObject(
  env: ObjectStorageEnv,
  key: string,
  value: ArrayBuffer,
  options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }
): Promise<void> {
  if (env.ASSET_BUCKET) {
    await env.ASSET_BUCKET.put(key, value, options);
    return;
  }
  const headers = gatewayHeaders(env, { "content-type": options?.httpMetadata?.contentType ?? "application/octet-stream" });
  for (const [name, item] of Object.entries(options?.customMetadata ?? {})) {
    headers.set("x-object-meta-" + name.toLowerCase().replace(/[^a-z0-9-]/g, "-"), item.slice(0, 500));
  }
  const response = await fetch(gatewayUrl(env, key), { method: "PUT", headers, body: value });
  if (!response.ok) throw new Error("BasicDeploy S3 upload failed (" + response.status + ").");
}

export async function getObject(env: ObjectStorageEnv, key: string): Promise<{ body: ReadableStream<Uint8Array>; httpMetadata?: { contentType?: string } } | null> {
  if (env.ASSET_BUCKET) return env.ASSET_BUCKET.get(key);
  const response = await fetch(gatewayUrl(env, key), { headers: gatewayHeaders(env) });
  if (response.status === 404) return null;
  if (!response.ok || !response.body) throw new Error("BasicDeploy S3 download failed (" + response.status + ").");
  return { body: response.body, httpMetadata: { contentType: response.headers.get("content-type") ?? undefined } };
}

export async function headObject(env: ObjectStorageEnv, key: string): Promise<{ httpMetadata?: { contentType?: string } } | null> {
  if (env.ASSET_BUCKET) return env.ASSET_BUCKET.head(key);
  const response = await fetch(gatewayUrl(env, key), { method: "HEAD", headers: gatewayHeaders(env) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("BasicDeploy S3 metadata check failed (" + response.status + ").");
  return { httpMetadata: { contentType: response.headers.get("content-type") ?? undefined } };
}

export async function deleteObject(env: ObjectStorageEnv, key: string): Promise<void> {
  if (env.ASSET_BUCKET) return env.ASSET_BUCKET.delete(key);
  const response = await fetch(gatewayUrl(env, key), { method: "DELETE", headers: gatewayHeaders(env) });
  if (!response.ok && response.status !== 404) throw new Error("BasicDeploy S3 delete failed (" + response.status + ").");
}
