# R13 · Enemy catalog and factory composition

The registry provides **54 authored enemy archetypes**, nine in each existing region. Each region has one advancing opponent, ranged/evasive opponent, orbiter, charger, defender, ambusher, baiter, burst striker, and rear support. The nine tactics are shared behavioral families, not 54 independent AI implementations. Every row has a unique range, speed, attack/recovery, and guard/movement signature before the art or seed is considered. Its identity also chooses proportions, head and stance tags, seven independently specified garment slots, a palette, and main/offhand items.

| Region | Archetypes |
|---|---|
| Hymir’s Hall | Hearth Votary, Bench-Wall Keeper, Trench-Cup Lurer, Candle Reeve, Beam Rat, Clapper Runner, Mead-Wheel Sentry, Feast Cutter, Oath Notary |
| Giant Highlands | Scree Breaker, Salt Ridge Bull, Saddle Minder, Needle-Ledge Warden, Flint Miller, Goat Steps, Quarry Cantor, Avalanche-Kin, Cairn Herald |
| Pursuit Pass | Snow Track, Fir Ghost, Snare Bearer, Ice Slinger, Antler Harrow, Sable Shiver, Hound Master, Hideblind Sentinel, High-Track Whistle |
| Broken Crossings | Bridge Bolt, Ferry Widow, Rust Lantern, Split-Deck Revenant, Catch-Chain Brute, Tide Debt, Keel Splitter, Wren Pile, Old Tolls |
| Serpent Coast | Brine Crawler, Kelp Dancer, Foam Hunter, Salt Priest, Reef Lug, Shoal Splitter, Conch Echo, Ebb Scissor, Pearl Nurse |
| Escape Ridge | Sky Veil, Ragged Aurora, Falcon Ash, White Torch, Thunder Echo, Hollow Step, Storm Sew, Bell Weather, Ridge Measure |

## What changes the encounter

**Bench-Wall Keeper vs. Beam Rat:** The keeper has an 0.86 guard strength, a deliberate 0.76-second windup, and 113 health, so entering its 1.48-meter coverage without reading the shield is costly. The rat has a 0.09 guard factor and 53 health, but a much faster approach and 0.28-second warning. Their defense, tempo, and survival profile differ before armor or body rendering.

**Ice Slinger vs. Sable Shiver:** The slinger's minimum range (2.63 m) sits beyond the shiver's maximum (1.57 m); the slinger seeks distance while the shiver presses in bursts. Their distinct configured modes use these values; they do not imply an unverified bespoke ice effect or a separate custom AI engine.

**Brine Crawler vs. Salt Priest:** A wide low quadruped with shell armor guards the wet approach. An upright caster with a layered robe deliberately keeps away, opening at slower windup and much longer reach. Telegraphed names and vocabulary describe the intended art/readability, not a promise that every cloth detail or named visual effect is individually modeled.

## Reusable construction

`Enemies → regional family → archetype → named kit → component → variant responsibility → concrete review check`

Seven reusable config operators resolve **378 independently addressable recipes** (54 × 7). These separate body, wardrobe, equipment, locomotion, tactical timing, telegraph, and encounter roles before runtime assembly. A recipe is an executable binding of a named algorithm to authored inputs, not a newly written engine. For example, `r13/body/brine-crawler` resolves to bounded seeded dimensions and quadruped support tags; `r13/tactics/brine-crawler` resolves the independent held-range timing and guard values.

- `getEnemyProfile(id)`: immutable authored base record, or `null`.
- `getEnemiesForRegion(indexOrId)`: nine ordered authored profiles for an existing region.
- `resolveEnemyRecipe(id, seed)`: returns the assembled record for the renderer/runtime. The seed varies form and surface wear within small bounds, not combat timing or archetype identity.
- `runEnemyKit(kitId, seed)`: run one recipe in isolation.
- `enemySemanticTree`: inspect the review hierarchy without executing the game.

Distances are meters, timing seconds, speed meters per second, and damage/health points. Guard, strafe and retreat are normalized. Geometry and animation systems are consumers of the catalog; the catalog itself has no rendering or side effects.

## Verification

`node --test tests/r13-enemy-catalog.test.mjs` exercises all rows, all recipe addresses, deterministic variation, geometry contract values, taxonomy closure, and mechanical profile uniqueness. `node factory-roJ/r13-enemy-catalog.mjs` regenerates the review JSON; `--check` checks exact reproducibility. The JSON does not load at startup. This proves the data and recipe layer. Enemy behavior in play and visual fidelity require separate integration evidence.
