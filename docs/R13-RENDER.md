# R13 · Clean edges without filtering the HUD

R12 had a multisampled browser canvas, but expedition lighting rendered geometry into its own single-sample target and drew a full-screen composite to that canvas. Default canvas multisampling does not give the already resolved trees and shorelines geometric coverage. R13 gives the arena and expedition the same final screen-space edge resolve.

- **Edges:** Directional FXAA estimates perceptual luma contrast and blends along detected edges. Low limits sensitivity and search span; balanced is the default and high targets finer lines. Add `?aa=off` for a no-post-pass reference.
- **Color and text:** Rendering, fog and the edge filter use linear color, with the usual canvas output conversion on the final pass only. Prefer a half-float target when supported, and bypass the pass if the framebuffer is incomplete. DOM text, controls and the HUD remain outside the filtered texture.
- **Depth:** The bilateral fog composite now keeps clear background and occupied foreground samples separate and clamps the sampling footprint to valid texels. That helps avoid sky/foreground bleeding at tree tops and ledges.
- **Water:** Fade glint contrast and increase roughness smoothly at distance without changing the surface mesh, water contact or world phase. Near riffles retain their visible motion.
- **Cost:** One extra canvas-sized resolve, with up to nine color taps near an edge and five elsewhere. This can smooth near and far geometric diagonals but doesn't remove all possible subpixel texture, geometry or animated shimmer.

## Pixel proof

At 432×300 in software Chromium, the geometric diagonal fixture read 0 intermediate coverage pixels with AA off, 1,114 with low, and 1,141 with balanced/high. The flat gray swatch was exactly RGBA [96,96,96,255] in all four modes, and the DOM HUD capture gave the same image hash in every mode. There were no runtime errors. See `artifacts/r13-render/pixel-fixture.json` and its matched PNGs. The fixture disables native canvas AA across all modes to isolate the effect of the resolve. These are quality checks; they are not hardware FPS measurements.

The same fixture with ACES filmic enabled reads RGBA [106,106,106,255] both with and without the edge resolve. Moving tone mapping to the final canvas pass was necessary because Three.js bypasses it while writing the intermediate target.

The full R13 production build then passed five matched expedition shots plus the arena smoke, with no runtime or WebGL errors. At 480×288 the Hall pair matched exactly on 100,488 of 138,240 pixels (72.7%) and had an average absolute channel change of 1.76 / 255; the camera/display setup and volume tier were identical. Sampled flat sky and stone pixels also matched exactly. Balanced used 20 volume steps and low used nine; both retained volumetric lighting. The animated river, captured twice at the same eye and target, produced distinct frames. The arena test exercises keyboard input and renders the resulting view; combat correctness is tracked separately.
