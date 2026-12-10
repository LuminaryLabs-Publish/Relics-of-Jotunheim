# R10 | Road Home

Use **H** to show or hide cue text for the way home. A small in-world diamond marks the next point on the actual road. Permanent boards mark the northern and southern river approaches and the timberline. The two faces distinguish **CAMP** from **WILDS**; their supports are placed on surveyed dry ground outside the tread. The route logic uses the real generated crossing, never a direct bearing through water. From off trail, it first points back to the correct bank or tread. Walking south passes through the crossing, timberline, the relic clearing, and back to camp.

R10 preserves R9 terrain and river recipes, authored content, streaming cadence and ray-marched light. The only camera change preserves player update when a capture observer follows a separate path. The next pass should exercise the alternate fork and second river before adding procedural quest content.

Read [the complete pass plan](R10-RETURN-ROUTE-PLAN.md). In the extracted playable ZIP, run `node serve-preview.mjs` and open `http://127.0.0.1:4173/?expedition=0`.
