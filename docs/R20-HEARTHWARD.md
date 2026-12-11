# R20 · Hearthward opening
Start in the inhabited Hymir’s Hall camp. The current playable build is a desktop browser build; nothing was deployed.

## Play
From the extracted playable ZIP, start `node serve-preview.mjs`, then open `http://127.0.0.1:4173/`.
- **Begin expedition** plays a 20-second opening; **Continue without intro** and **Skip opening** go directly to the playable camp. The title also has Character Creator and Training Arena. Use `/?play=1` to bypass the menu in local QA.
- Open **Character Creator** to set adult age, adjust the existing identity, and preview motion. **Apply to my character** resumes the game at the same location. The configured character is saved on this browser. Age 20 is the starting default and minimum.
- **E** or **Speak** at spawn opens Skadi’s choices. **1 / 2 / 3** or the on-screen buttons bind Waylight, Hearthseal, or Stormglass. **G** casts the active relic. Waylight briefly shows the route home, Hearthseal lights its immediate surroundings, and Stormglass identifies the nearest unclaimed rune.
- Walk north between the cabins for the existing expedition. **R** returns to camp. The old arena remains at `/?arena=1`.
- The standalone creator is `/character-foundry.html`. The matched native Blender/Nexus export viewer is `/r18-compare.html` (legacy URL, this build’s age-72 character). Change the preview clip to Walk to see the paired procedural output.

## Reuse
`factory-roJ/r20-plans.json` contains all 13 plans and their acceptance checks. `factory-roJ/r20-factory-map.json` maps executable kit interfaces. The append-only `factory-roJ/expedition-spine.jsonl` logs every work item and its evidence.
- Run `node scripts/r20-export-factories.mjs artifacts/r20/assets 90121` from the source workspace to regenerate the camp, actor assets, generated graph and manifest.
- Age is an art-directed adult development parameter, not a medical estimate. Fantasy profiles use human-equivalent years. It does not change movement speed, hit rules, or Nexus world contacts.
- The two cabins are exterior assets with closed doors; the workshop is open. This pass does not add furnished cabin interiors, combat spells, or a new campaign.
