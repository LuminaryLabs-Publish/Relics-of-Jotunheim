# Relics of Jotunheim: ten-minute playtest and master update

This is a review of five real desktop gameplay segments totaling **10:00**, not one uninterrupted save or a complete campaign run. The capture uses a controlled input clock and 3,600 directly rendered frames at 6 fps. The separate cinematic is excluded. It is a diagnostic recording, not a target-hardware performance measurement. The new town/font/hair candidate is reviewed separately; this longer tape establishes the R20.1 gameplay baseline.

## What the full recording shows

| Time | What played out | What it means for the next pass |
| --- | --- | --- |
| 00:02–00:56 | Spoke to the guide, cast Waylight, Hearthseal and Stormglass; recovered Wayfinder and walked back. | The entry has a functional loop. The choice needs a distinct problem out in the world; right now all three are demonstrated from one spot. Hearthseal and Stormglass are most visually distinct, but their bright center effects can cover the player. |
| 02:10–02:23 | Reached Storm’s Latch, held to attune, and returned. An earlier recording stopped dead at the east cabin; the clip here uses the corrected layout. | Checking one route or a clean spawn isn’t enough. Attach a corridor clearance test to town composition and drive every affected route both ways. |
| 04:13–04:27 | Reached the Echo Stone, cast to resonate, claimed the rune, and walked back. | Resonance is a real two-step interaction and a good center for a puzzle. Make the physical response unmistakable before adding more variants. |
| 06:13–06:28 | Reached and claimed Wayfinder in Giant Highlands and returned. | The colder light helps the chapter read differently, but the route still plays much like Hearthward. Add a distinct decision or hazard, not just a palette swap. At 06:45 the open fog makes branches visible; retain that read while replacing the repeated flat road edges and abrupt mountain silhouettes. |
| 08:00–09:11 | Started the hunt, lost by about 08:20, restarted at 08:44, then attuned Warden Seal and got back. | Recovery works; successful combat did not pass this run. Prioritize a clearer tell and a shorter retry. Do not treat the idle period before restart as content or claim a trial win. |

**My call:** Stop widening the map for this pass. Make the first journey and the next region feel like two distinct experiences. A town that gives you a reason to leave, an actual payoff for what you chose, and a fight you can read are worth more than another square kilometer. The current recording covers functional breadth, but the repeating road laps expose a lack of authored decisions between those endpoints.
## R21: The road should answer a question the camp asks

**Player outcome:** Start a fresh expedition, understand why the road matters, choose a relic for a purpose, use it to solve a route decision, recover a rune, resolve one encounter, and return with a change that carries forward. This should feel like one chapter, not a village menu, a walking route, and an encounter demo next to each other. Fix the connections before adding more map area.

### 1. Entry, camera and interface
Make the title and its basic controls available before the whole first district finishes warming up. Use the opening’s final shot to point at the first landmark the player can actually reach, then hand the camera and control back gradually. Keep Begin, Continue, Creator, and Arena distinct. On the first walk, show one objective, one contextual action, and only the combat status that matters now; don’t leave three tutorial panels competing for center screen. Confirm skip reaches the identical spawn, Creator apply never resets position, and narrow layouts don’t cover the talk or interaction prompt.

### 2. Place, route and discovery
Treat every placed building, tree cluster, boulder, river crossing and encounter boundary as part of a route’s contract. Upgrade the placement kit to reserve build, path-width and camera envelopes together before the seed is approved. Walk each critical route in both directions at gameplay speed, not just a centerline calculation. Establish a main path, a readable, riskier alternate, and a way to rejoin it after taking a shortcut. Make landmarks lead the player without continuous arrows. Use distinct terrain warmth, tree shapes, rock fractures and lit facades as cues, then verify those cues survive fog and low detail.

### 3. Camp and residents
Give Skadi, Ivar and Yrsa different advice and a reason to ask a follow-up. A resident encounter should set up a payoff in the next place, not show the same three choices under four different names. Make the open workshop feel occupied with a clear work posture, table interaction and ambient life; add only one enterable interior if it contributes to play. Keep all roles composable through the resident and conversation factories so a future district can use the same checks.

### 4. Relics and magic
Make Waylight, Hearthseal and Stormglass distinct utilities instead of just distinct effects. Use Waylight to expose the trail at a genuine fork, Hearthseal to make a dark passage readable, and Stormglass to resolve a rune that otherwise looks like scenery. Give each a wind-up, recognizable shape, useful payoff and short decay. Keep progression saves separate and avoid changing combat timing in the same work item. Build one decision that genuinely plays differently with each relic; preserve legacy rune interactions and return cues.

### 5. Character, animation and combat
Keep ages and character recipes portable; spend the art pass on eyelids, mouth, clothing seams and more natural silhouette rather than random new presets. Refine stance transitions, planted feet on slopes, shoulder-camera clearance, and anticipation/recovery overlap. Give a first rival an unmissable tells → dodge/guard → counter → trophy beat and a short retry from earned progress. Preserve combat stats while tuning readability. Validate one young and one older body with the same controller/rig contract, and compare a meaningful posed native clip on Blender and Nexus rather than treating successful export as a visual pass.

### 6. World composition, lighting and audio
One focus check per active kit: terrain and path seams, rock normals and contacts, evergreen/shrub LOD transitions, grass ground texture, snow/material joints, architecture placement, river clarity, sky and god-ray legibility, streaming and frame pacing. Reassemble and walk the game after the kit changes. Use footfalls, wind exposure, hearth warmth, the rune’s call and the rival’s wind-up as spatial information; audio should reinforce readable visuals, not rescue broken ones. Keep the existing world, but stop extending its size until the route has a believable density of decisions and things to discover.

### 7. Outcome gates and the evidence that counts
- Native desktop: a fresh run gets from the title through intro/skip, camp, choice, one rune, one encounter and back to camp. All six entry corridors clear after composition; one alternate walked and rejoined without reset. No game-ending blocker or dropped progress.
- First-time player: one unguided run shows the player can say where to go, why their relic matters, and what risk the rival signals. A scripted replay validates wiring, not discoverability.
- Saves: reload after relic selection, after rune recovery and after the encounter; compare title Continue, manual restart, and chapter change without losing earned progression.
- Visual/technical: isolate changed kits, then compare matched stills/multiple angles and a representative seed grid. Capture frame pacing separately on target desktop hardware; report median and slow frames, plus peak scene counts, instead of treating video frame rate as game performance.
- Deliverables: exact build revision and small replay receipt; a normal-settings gameplay recording with authentic frames; no claim that a single ten-minute sample qualifies every chapter, failure state, or hardware target.

**Dependency order:** fix the path and first-run controls first; connect the camp–relic–rune flow second; tune motion/encounter and scene presentation against the connected flow; then qualify persistence, route alternatives, and performance. Expand content only after the same complete loop passes.
