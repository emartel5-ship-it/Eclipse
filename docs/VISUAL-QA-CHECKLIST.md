# ECLIPSE in-game visual QA

Automated tests verify numerical and structural properties. They do not prove that the world looks natural, that the player can read the terrain, or that the rendered game performs well on the target Chromebook.

## Capture protocol

Use the actual game scene, not a concept image or the isolated map preview.

For every review session, record:
- Git commit being inspected.
- Browser and device.
- Graphics settings and viewport size.
- Whether all visible terrain chunks finished loading.
- Any visible chunk seams, holes, floating water, material discontinuities or missing textures.

Capture the same views after major terrain changes so comparisons remain meaningful.

## Required views

- Ancient Forest: Ranger's Clearing, Elder Tree, main river floodplain, Mossfall tributary and Whispering Marsh.
- Highlands: Northwatch skyline, Broken Pass, western cirque, glacial valley and eastern cirque outlet.
- Forgotten Kingdom: Old Village approach, Sunken Courtyard, western escarpment and Crownkeep spur.
- Eclipse Sanctuary: outer caldera rim, southern gate, inner basin and eastern bench.
- Connections: Forest–Kingdom road transition, Forest–Sanctuary route, and the planned Highlands–Forest river corridor.
- Streaming: walk across at least two chunk boundaries in each biome while watching for height, normal and material seams.

## Realism review

For each view, assess:
- Large-scale silhouette: believable connected landforms, not isolated bumps or repeated blobs.
- Terrain profile: rounded shoulders, varied slopes, plausible saddles and drainage.
- Scale: rocks, trees, structures and water read at believable world scale.
- Materials: PBR maps tile coherently and do not visibly stretch or abruptly switch at biome edges.
- Water: river and waterfall surfaces follow the channel, remain above the bed and meet banks naturally.
- Lighting: forms remain readable without hiding terrain defects.
- Performance: no sustained stalls during chunk loading; note actual device observations rather than inferring them from desktop CI.

## Review outcome

For every issue, record location, reproduction steps, severity, screenshot filename and the relevant commit. Do not mark a visual item complete from source inspection or automated tests alone.

## Current limitation

The connected GitHub workflow can run source tests and production builds, but it does not currently provide an interactive browser session for inspecting the live game. A user-provided in-game screenshot or a future browser-based QA runner is required for genuine visual sign-off.


## Terrain material coverage gate

Record `pbrMaterialCount`, `fallbackMaterialIds`, and `failedTextureSets` from the live terrain diagnostics. A palette-only material is an intentionally unimported surface contract; a failed texture set is a broken import and must be fixed. Current baseline at commit `647dba1`: 4 PBR material sets, 13 palette-only sets, and no failed texture sets. The next texture pass should target Highlands first and compare the actual game render at matched camera/lighting before accepting the new maps. Do not infer visual quality from the counts alone.
