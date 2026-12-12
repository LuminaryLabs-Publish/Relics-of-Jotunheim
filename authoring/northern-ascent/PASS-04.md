# Northern Ascent · Traversal milestone
The climb joins the last segment of the valley trail and uses seeded rounded switchbacks to gain altitude to 600 m. Its path surface is a separate Nexus Authoring mesh; the terrain around it is graded from the same centerline. The ten prior summit LODs keep their fixed perimeter design. Nearby terrain uses LOD0 for traversal. The western wall and walk-up cave are not part of the climb.

Open the standalone HTML in Chrome. Press 7 for the trailhead, WASD to walk, Shift to sprint, mouse drag or arrows to look; E inspects the small relic marker. Button 5 still leads to the cave approach. The relic is a traversal checkpoint here, not the full quest or win trigger.

Source uses the existing prototype's pinned NexusEngine, Three.js, Vite and Playwright. Run Vite build --base ./ and python portable.py. Run node --test tests/*.test.mjs. verify-ascent.mjs replays real key state with accelerated fixed simulation steps in the same outdoor movement code; not a timing or human playtest. Chrome verification expects this prototype folder at /tmp/roj-hike or the URL adjusted in the script.

Outstanding: game runtime takes ownership of the approved terrain and quest anchors; protect saves and the current town/sea/Serpent return loop. Next visual pass needs textured path edges, a sculpted summit shelf, and rolling valley fog/cloud bands.
