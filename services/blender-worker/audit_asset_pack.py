#!/usr/bin/env python3
"""Audit GLB packs without modifying source files.

A GLB file is treated as one product unless nodes explicitly carry an
assetId/productId in their glTF extras. Mesh objects are components, not
automatically separate products. Visual quality and licensing always require
human review.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import struct
from pathlib import Path
from typing import Any

GLB_MAGIC = b"glTF"
JSON_CHUNK = b"JSON"
TRIANGLES = 4


def read_glb(path: Path) -> dict[str, Any]:
    raw = path.read_bytes()
    if len(raw) < 20:
        raise ValueError("file is too small to be a GLB")
    magic, version, declared_length = struct.unpack_from("<4sII", raw, 0)
    if magic != GLB_MAGIC:
        raise ValueError("missing glTF binary header")
    if version != 2:
        raise ValueError(f"unsupported GLB version {version}; expected 2")
    if declared_length != len(raw):
        raise ValueError(f"header length {declared_length} does not match file size {len(raw)}")

    offset = 12
    document = None
    chunks: list[tuple[bytes, int]] = []
    while offset < len(raw):
        if offset + 8 > len(raw):
            raise ValueError("truncated chunk header")
        chunk_length, chunk_type = struct.unpack_from("<I4s", raw, offset)
        offset += 8
        end = offset + chunk_length
        if end > len(raw):
            raise ValueError("truncated GLB chunk")
        chunks.append((chunk_type, chunk_length))
        chunk = raw[offset:end]
        offset = end
        if chunk_type == JSON_CHUNK:
            document = json.loads(chunk.decode("utf-8").rstrip("\x00 \t\r\n"))
    if document is None:
        raise ValueError("GLB has no JSON chunk")
    return {"raw": raw, "json": document, "chunks": chunks}


def audit(path: Path) -> dict[str, Any]:
    parsed = read_glb(path)
    doc = parsed["json"]
    meshes = doc.get("meshes", [])
    nodes = doc.get("nodes", [])
    materials = doc.get("materials", [])
    accessors = doc.get("accessors", [])
    images = doc.get("images", [])
    textures = doc.get("textures", [])

    mesh_instances = []
    explicit_products: dict[str, dict[str, Any]] = {}
    for node_index, node in enumerate(nodes):
        mesh_index = node.get("mesh")
        if mesh_index is None or not isinstance(mesh_index, int) or mesh_index >= len(meshes):
            continue
        extras = node.get("extras") or {}
        product_id = extras.get("assetId") or extras.get("productId")
        instance = {
            "nodeIndex": node_index,
            "nodeName": node.get("name", f"node-{node_index}"),
            "meshIndex": mesh_index,
            "meshName": meshes[mesh_index].get("name", f"mesh-{mesh_index}"),
        }
        mesh_instances.append(instance)
        if isinstance(product_id, str) and product_id.strip():
            entry = explicit_products.setdefault(product_id, {"id": product_id, "nodes": []})
            entry["nodes"].append(instance)

    triangles = 0
    vertices = 0
    primitive_count = 0
    primitive_modes: dict[str, int] = {}
    for mesh in meshes:
        for primitive in mesh.get("primitives", []):
            primitive_count += 1
            mode = primitive.get("mode", TRIANGLES)
            primitive_modes[str(mode)] = primitive_modes.get(str(mode), 0) + 1
            indices = primitive.get("indices")
            if isinstance(indices, int) and indices < len(accessors):
                count = int(accessors[indices].get("count", 0))
                if mode == TRIANGLES:
                    triangles += count // 3
            elif mode == TRIANGLES:
                position = (primitive.get("attributes") or {}).get("POSITION")
                if isinstance(position, int) and position < len(accessors):
                    triangles += int(accessors[position].get("count", 0)) // 3
            position = (primitive.get("attributes") or {}).get("POSITION")
            if isinstance(position, int) and position < len(accessors):
                vertices += int(accessors[position].get("count", 0))

    warnings = []
    if not images:
        warnings.append("No embedded image textures; inspect material appearance and procedural/shader compatibility.")
    if not materials:
        warnings.append("No material definitions found.")
    if not doc.get("asset", {}).get("generator"):
        warnings.append("GLB generator metadata is missing.")
    if not explicit_products:
        warnings.append("No explicit per-product IDs in node extras; count this file as one product, not one product per mesh.")
    if not (doc.get("asset", {}).get("copyright") or doc.get("asset", {}).get("extras", {}).get("license")):
        warnings.append("No licence metadata found; do not publish until source and licence are verified.")

    file_products = list(explicit_products.values()) if explicit_products else [{
        "id": path.stem,
        "nodes": mesh_instances,
        "grouping": "single-file",
    }]
    return {
        "file": path.name,
        "sha256": hashlib.sha256(parsed["raw"]).hexdigest(),
        "bytes": len(parsed["raw"]),
        "format": "glb",
        "gltfVersion": doc.get("asset", {}).get("version"),
        "generator": doc.get("asset", {}).get("generator"),
        "counts": {
            "products": len(file_products),
            "nodes": len(nodes),
            "meshInstances": len(mesh_instances),
            "meshes": len(meshes),
            "primitives": primitive_count,
            "verticesReferenced": vertices,
            "trianglesEstimated": triangles,
            "materials": len(materials),
            "images": len(images),
            "textures": len(textures),
        },
        "primitiveModes": primitive_modes,
        "products": file_products,
        "warnings": warnings,
        "decision": "needs-human-review",
        "checks": {
            "containerValid": True,
            "visualQuality": "not-assessed",
            "topologyAndNormals": "not-assessed",
            "runtimePerformance": "not-assessed",
            "licence": "unverified",
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only GLB pack auditor")
    parser.add_argument("input", type=Path, help="GLB file or directory containing GLB files")
    parser.add_argument("--output", type=Path, help="JSON report path (default: stdout)")
    args = parser.parse_args()

    files = [args.input] if args.input.is_file() else sorted(args.input.rglob("*.glb"))
    files = [p for p in files if p.is_file() and p.suffix.lower() == ".glb"]
    if not files:
        parser.error("no .glb files found")

    results = []
    for path in files:
        try:
            results.append(audit(path))
        except Exception as exc:  # one corrupt file must not stop a whole pack audit
            results.append({
                "file": path.name,
                "decision": "reject-container",
                "error": str(exc),
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "bytes": path.stat().st_size,
            })

    report = {
        "schemaVersion": 1,
        "tool": "NEXUS GLB Pack Auditor",
        "sourceFiles": len(files),
        "verifiedProducts": sum(r.get("counts", {}).get("products", 0) for r in results),
        "results": results,
        "policy": "Original files are read-only. Meshes are not promoted to separate products without explicit product IDs or curator confirmation.",
    }
    output = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(output, encoding="utf-8")
    else:
        print(output, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
