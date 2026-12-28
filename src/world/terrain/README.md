# World terrain

ECLIPSE terrain is authored in world-space data and streamed as bounded Three.js chunks. Terrain sampling, region ownership, material classification, mesh generation, and rendering stay separate from player animation and combat logic.

## Terrain pipeline

1. Region heightfields and large landform fields define the broad world shape.
2. The fixed terrain sampler resolves region ownership and terrain height at world coordinates.
3. Surface-style classification selects a primary material and, where authored, a secondary material plus blend weight.
4. Chunk mesh generation samples a globally aligned lattice, calculates world-space normals, and records per-triangle material pairs.
5. The Three.js adapter welds compatible vertices and creates geometry groups for each primary/secondary pair.
6. The terrain runtime streams a bounded nearest-first chunk window around the player.

## Surface transitions

Terrain blend weights are stored as a per-vertex `blendWeight` attribute. Each triangle has a single material pair, so its three vertices carry the same transition weight. The renderer creates a small material variant for each pair and injects a blend into the standard material shader. Pair identity stays in CPU-side geometry groups; only the blend weight is uploaded as a custom vertex attribute, avoiding an unused per-vertex material-index buffer.

The current shader blends albedo, roughness, normal maps, and ambient occlusion for both surfaces. Albedo, roughness, and AO use world-space triplanar sampling; normal maps are decoded per projection, reoriented into object space, blended, and transformed into view space using the terrain normal matrix. The same natural blend weight is used for every PBR channel so transitions do not change material identity abruptly. Shader injection checks that each required Three.js chunk exists and fails the chunk build explicitly if the upstream shader layout changes.

Blend variants are owned by their terrain chunk and disposed when that chunk leaves the streaming window. Base materials and shared textures remain owned by the runtime material set.

## Performance and verification

- The runtime caps active terrain chunks and limits per-chunk sampling resolution.
- Highlands use a finer mesh spacing than the other broad regions.
- Terrain sampling is cached per chunk, and neighbouring chunks use the same world-space height/normal sampling rules.
- Automated tests cover blend classification, pair grouping, shader injection inputs, chunk cleanup, and streaming bounds.

A passing automated build does not replace visual inspection in a browser. Mountain silhouettes, texture scale, transition appearance, and Chromebook frame time still need in-game review.
