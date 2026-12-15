import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

const required = ["S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY", "S3_BUCKET", "NEXUS_STORAGE_GATEWAY_TOKEN"];
for (const name of required) if (!process.env[name]) throw new Error("Missing required environment variable: " + name);
const token = Buffer.from(process.env.NEXUS_STORAGE_GATEWAY_TOKEN);
const maxBytes = 26 * 1024 * 1024;
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION || "us-east-1",
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY },
  forcePathStyle: true
});

function authorized(req) {
  const value = req.headers.authorization || "";
  if (!value.startsWith("Bearer ")) return false;
  const candidate = Buffer.from(value.slice(7));
  return candidate.length === token.length && timingSafeEqual(candidate, token);
}
function keyFromPath(pathname) {
  if (!pathname.startsWith("/objects/")) return null;
  const raw = pathname.slice("/objects/".length);
  if (!raw) return null;
  const parts = raw.split("/").map(part => decodeURIComponent(part));
  if (parts.some(part => !part || part === "." || part === ".." || /[\\\\\x00-\x1f]/.test(part))) return null;
  return parts.join("/");
}
async function readBody(req) {
  const declared = Number(req.headers["content-length"] || 0);
  if (declared > maxBytes) throw Object.assign(new Error("File exceeds 26 MB limit."), { status: 413 });
  const chunks = []; let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw Object.assign(new Error("File exceeds 26 MB limit."), { status: 413 });
    chunks.push(chunk);
  }
  if (!total) throw Object.assign(new Error("Empty files are not accepted."), { status: 400 });
  return Buffer.concat(chunks, total);
}
function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}
const app = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    if (url.pathname === "/health" && req.method === "GET") return send(res, 200, { ok: true, service: "nexus-basicdeploy-object-storage" });
    const key = keyFromPath(url.pathname);
    if (!key) return send(res, 404, { error: "Object not found." });
    if (!authorized(req)) return send(res, 401, { error: "Unauthorized." });
    if (req.method === "PUT") {
      const body = await readBody(req);
      const metadata = {};
      for (const [name, value] of Object.entries(req.headers)) {
        if (name.startsWith("x-object-meta-") && typeof value === "string") metadata[name.slice(14)] = value.slice(0, 500);
      }
      await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: String(req.headers["content-type"] || "application/octet-stream"), Metadata: metadata }));
      return send(res, 200, { stored: true, sizeBytes: body.length });
    }
    if (req.method === "GET") {
      let object;
      try { object = await s3.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key })); }
      catch (error) { if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NoSuchKey") return send(res, 404, { error: "Object not found." }); throw error; }
      res.writeHead(200, { "content-type": object.ContentType || "application/octet-stream", "content-length": object.ContentLength, "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" });
      if (!object.Body) return res.end();
      for await (const chunk of object.Body) res.write(chunk);
      return res.end();
    }
    if (req.method === "HEAD") {
      try {
        const object = await s3.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
        res.writeHead(200, { "content-type": object.ContentType || "application/octet-stream", "content-length": object.ContentLength || 0, "cache-control": "no-store" });
        return res.end();
      } catch (error) {
        if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound") return res.writeHead(404).end();
        throw error;
      }
    }
    if (req.method === "DELETE") {
      await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
      return send(res, 200, { deleted: true });
    }
    res.setHeader("allow", "GET, HEAD, PUT, DELETE");
    return send(res, 405, { error: "Method not allowed." });
  } catch (error) {
    console.error("storage gateway request failed:", error?.name || "Error");
    return send(res, error?.status || 502, { error: error?.status ? error.message : "Object storage operation failed." });
  }
});
const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => console.log("NEXUS object storage gateway listening on", port));
