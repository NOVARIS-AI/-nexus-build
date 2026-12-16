# NEXUS asset intake and refurbishment policy

## Intake sequence

1. Preserve every source file unchanged and calculate SHA-256.
2. Run the read-only GLB pack auditor before Blender processing.
3. Treat one GLB as one product unless the file explicitly identifies product groups or a curator confirms the split. Meshes, nodes, studs, rings and other decorative parts are components—not separate catalogue products.
4. Keep each candidate in quarantine until source, licence and visual quality are reviewed.
5. Refurbish into a new output directory. Never overwrite the submitted source or an already-published Store asset.
6. Run export, preview, geometry and runtime checks on the refurbished copy.
7. Publish only after a curator approves the asset and records its source/licence.

## Auditor

Run:

```bash
python services/blender-worker/audit_asset_pack.py ./incoming --output ./reports/intake.json
```

The auditor validates GLB v2 container structure, records SHA-256, counts nodes/mesh instances/meshes/primitives, estimates vertices and triangles from accessors, counts materials and embedded images, and reports licence/metadata gaps. It does not claim to assess visual quality, normals, UVs, topology, rigging, animation, or runtime suitability.

## Curation grades

- **Premium** — visual quality, geometry, materials, preview, optimisation and licence all pass.
- **Good** — usable with minor documented fixes.
- **Needs refurbishment** — promising source, but requires a new derivative export and re-review.
- **Reject** — corrupt, unsuitable, duplicated, unsafe to use, or rights cannot be established.

A machine-generated report may recommend review, but cannot assign Premium/Good or approve publication. A missing licence is a publication blocker, not permission to assume public-domain or open-source status.

## Current uploaded sample

The inspected `asset.glb` is a valid GLB v2 file with 26 nodes, 26 meshes and 26 materials. It has no embedded images and no verified licence metadata. Its 26 meshes are components within one file; they are not evidence of 26 independent products, much less 1,000. It remains one candidate requiring visual, technical and rights review. The original is preserved.
