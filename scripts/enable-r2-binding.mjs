import { readFile, writeFile } from "node:fs/promises";

const path = "wrangler.jsonc";
const config = JSON.parse(await readFile(path, "utf8"));
const bindings = Array.isArray(config.r2_buckets) ? config.r2_buckets.filter(item => item.binding !== "ASSET_BUCKET") : [];
bindings.push({ binding: "ASSET_BUCKET", bucket_name: "nexus-build-assets" });
config.r2_buckets = bindings;
await writeFile(path, JSON.stringify(config, null, 2) + "\n");
console.log("Enabled the ASSET_BUCKET binding for this deployment.");
