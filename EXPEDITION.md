# Relics of Jotunheim: prebuilt Expedition prototype

This is a sandbox edition, pinned to public source `d9fc36f7d7620bdfdabebf57a31d1f5505dbb282`.
No changes were deployed. This pack contains the factory, the editable graph, the
catalogue it builds, the local game source, and a prebuilt runnable Web build.

## Play

Extract and run `node serve-preview.mjs` from the extracted game directory.
Open http://127.0.0.1:4173/?expedition=0. WASD moves; Shift sprints; E claims a
nearby rune; G casts a visual relic echo. Use the region selector to visit the
six named landscapes. The original arena remains the default at
http://127.0.0.1:4173/. The original movement and rig run in the expedition;
the arena's rival combat is not expanded into six battles. Runes save separately
per region in local storage. The on-screen region selector is not an unlock system.

## Reuse

- `node factory-roJ/build.mjs` compiles materials, terrain geometry, shrine
  locations, prop placement and a catalogue of VFX parameter combinations as
  pregenerated data, not as an online generation job.
- `SEED=918 PROPS_PER_REGION=144 SITES_PER_REGION=4 node factory-roJ/build.mjs`
  changes quantities and placement without rewriting the runtime. The master
  factory calls independent terrain, site, prop and effect factories. Regenerate,
  rebuild, and rerun acceptance whenever a configuration changes.
- The default produces six 192 m × 192 m regions, 576 placed prop assemblies of
  eight types, and 36 rune sites. The 1,024 VFX entries are parameter combinations
  across eight shape families, not 1,024 manually authored mechanics.
- `factory-roJ/master-hierarchy.json` contains broad domains and deeply defined
  entities. The TXT file is its readable hierarchy. The JSONL spine points to
  the graph, generated content, and next validation step. Graph declarations do
  not imply that every proposed gameplay entity already has a factory.
- `node factory-roJ/export-native.mjs` applies the pinned Nexus Authoring
  operation to each terrain and checks exact authored coordinates and faces.
  The game draws the same generated geometry through its existing Three.js
  presentation layer; Nexus native motion/contact drives the player.
- Rebuild using the pinned Engine setup in the original README and the
  temporary compatibility step in `.github/workflows/deploy.yml`. No Blender
  is needed for this factory slice.

## Scope and receipts

Six hours is a campaign pacing target (36 planned ten-minute beats), not the
runtime or the variety of the current rune interaction. This is an initial
procedural content proof, not an AAA campaign. Mature encounters, varied
progression and the complete Hymir's Pursuit failure/win journey remain open.

The game source, the runtime tests and the rendered expedition proof are
distinct. See `artifacts/expedition/` for actual checks. The capture uses real
keyboard input and region selection in a running build, without state injection.
