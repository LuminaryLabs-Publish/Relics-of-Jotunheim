// Render-only, deterministic river response. Shader coordinates are world meters;
// translated/clipped patches cannot reset the waves or modify shoreline geometry.
import * as T from 'three';

const TAU = 2 * Math.PI;
const SHALLOW = .84;
const SLOPE_LIMIT = .19;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const u = clamp((v - lo) / (hi - lo), 0, 1);
  return u * u * (3 - 2 * u);
};
// Wavelength-dependent low pass. Near crossings retain all useful bands;
 // distance and pixel footprint suppress subpixel highlights in motion.
const fadeBand=(phaseFootprint)=>1-smooth(.52,2.35,phaseFootprint);
const modPhase = v => ((v % TAU) + TAU) % TAU;
const QUALITY = Object.freeze({ low: 2, balanced: 4, high: 5 });
const PASSES = Object.freeze([
  { bands: 1, bank: false, light: false, filter: false },
  { bands: 2, bank: true, light: false, filter: false },
  { bands: 3, bank: true, light: true, filter: false },
  { bands: 4, bank: true, light: true, filter: true },
  { bands: 5, bank: true, light: true, filter: true }
].map(Object.freeze));
const BANDS = Object.freeze([
  // offset from downhill direction, wavelength, speed, amplitude
  [-.27, 4.50, 1.20, .0260],
  [ .46, 2.03,  .86, .0130],
  [-.72, 1.15,  .65, .0070],
  [ .18,  .68,  .45, .0037],
  [1.01,  .41,  .37, .0015]
].map(Object.freeze));

function profileFor({ pass = 5, quality = 'balanced', flow = [-.98, .16] } = {}) {
  if (!Number.isInteger(pass) || !PASSES[pass - 1]) throw new RangeError('water pass must be 1..5');
  if (!Object.hasOwn(QUALITY, quality)) throw new RangeError('unknown water quality');
  if (flow.length !== 2 || !flow.every(Number.isFinite) || Math.hypot(...flow) < 1e-8) {
    throw new TypeError('water flow needs a finite nonzero XZ direction');
  }
  const base = Math.atan2(flow[1], flow[0]);
  return { ...PASSES[pass - 1], pass, quality, bands: BANDS.slice(0, Math.min(PASSES[pass - 1].bands, QUALITY[quality]))
    .map(([angle, length, speed, amplitude], i) => {
      const k = TAU / length;
      return { x: Math.cos(base + angle) * k, z: Math.sin(base + angle) * k, rate: k * speed, amplitude, offset: i * 1.932 };
    }) };
}

// Independent reference consumer for terrain/asset review tools and deterministic tests.
// virtualHeight is diagnostic shading input, deliberately not contact/surface height.
export function inspectR11Water({ x, z, depth = SHALLOW, time = 0, footprint = 0, ...options }) {
  if (![x, z, depth, time, footprint].every(Number.isFinite)) throw new TypeError('non-finite water sample');
  const profile = profileFor(options);
  let virtualHeight = 0, gx = 0, gz = 0;
  for (const band of profile.bands) {
    const phase = band.x * x + band.z * z - modPhase(band.rate * time) + band.offset;
    const aa = profile.filter ? fadeBand(Math.max(0, footprint) * Math.hypot(band.x, band.z)) : 1;
    virtualHeight += aa * band.amplitude * Math.sin(phase);
    const slope = aa * band.amplitude * Math.cos(phase);
    gx += slope * band.x; gz += slope * band.z;
  }
  const bank = profile.bank ? smooth(.005, .26, depth) : 1;
  const magnitude = Math.hypot(gx, gz);
  const strength = bank * Math.min(1, SLOPE_LIMIT / Math.max(.0001, magnitude));
  return { virtualHeight: virtualHeight * bank, offsetMeters: 0, slope: [gx * strength, gz * strength],
    depthMix: profile.bank ? smooth(.02, SHALLOW, depth) : 1, bands: profile.bands.length };
}

const decimal = v => v.toFixed(9);

export function createR11WaterKit({ depthAttribute = false, ...options } = {}) {
  const profile = profileFor(options);
  const phases = profile.bands.map(() => ({ value: 0 }));
  const shallow = { value: new T.Color('#518477') };
  const deep = { value: new T.Color('#22596a') };
  const material = new T.MeshStandardMaterial({
    color: 0xffffff, roughness: .35, metalness: .06,
    side: T.DoubleSide, depthWrite: true, transparent: false
  });
  material.name = 'R11 procedural river surface';
  material.customProgramCacheKey = () => JSON.stringify(['r11-river', depthAttribute, profile]);
  material.onBeforeCompile = shader => {
    shader.uniforms.r11WaterShallow = shallow;
    shader.uniforms.r11WaterDeep = deep;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vR11WaterXZ;
        varying float vR11RiverDepth;
        ${depthAttribute ? 'attribute float riverDepth;' : ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vR11WaterXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
        vR11RiverDepth = ${depthAttribute ? 'max(riverDepth, 0.0)' : decimal(SHALLOW)};`);

    const calculations = profile.bands.map(({ x, z, amplitude, offset }, i) => `
      vec2 k${i} = vec2(${decimal(x)}, ${decimal(z)});
      float a${i} = dot(k${i}, vR11WaterXZ) - r11WaterPhase${i} + ${decimal(offset)};
      float w${i} = ${profile.filter ? `1.0 - smoothstep(0.52, 2.35, fwidth(a${i}))` : '1.0'};
      r11Wave += w${i} * ${decimal(amplitude)} * sin(a${i});
      r11Gradient += w${i} * ${decimal(amplitude)} * cos(a${i}) * k${i};
    `).join('');
    phases.forEach((uniform, i) => { shader.uniforms[`r11WaterPhase${i}`] = uniform; });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vR11WaterXZ;
        varying float vR11RiverDepth;
        uniform vec3 r11WaterShallow, r11WaterDeep;
        ${phases.map((_, i) => `uniform float r11WaterPhase${i};`).join('\n')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float r11Wave = 0.0;
        vec2 r11Gradient = vec2(0.0);
        ${calculations}
        float r11Bank = ${profile.bank ? 'smoothstep(0.005, 0.26, vR11RiverDepth)' : '1.0'};
        float r11DepthMix = ${profile.bank ? 'smoothstep(0.02, 0.84, vR11RiverDepth)' : '1.0'};
        r11Gradient *= r11Bank * min(1.0, ${decimal(SLOPE_LIMIT)} / max(0.0001, length(r11Gradient)));
        // Filter glint contrast separately from the underlying broad wave motion.
        float r11DetailEnvelope = 1.0 - smoothstep(12.0, 48.0, length(vViewPosition));
        float r11Glint = clamp(r11Wave * 22.0, -1.0, 1.0) * r11Bank;
        float r11Shimmer = r11Glint * mix(0.36, 1.0, r11DetailEnvelope);
        diffuseColor.rgb *= mix(r11WaterShallow, r11WaterDeep, r11DepthMix) * (1.0 + 0.18 * r11Shimmer);
        ${profile.pass === 5 ? `float r11Riffle = smoothstep(0.17, 0.70, r11Shimmer) * (1.0 - r11DepthMix) * (1.0 - smoothstep(9.0, 34.0, length(vViewPosition))) * 0.31;
        diffuseColor.rgb = mix(diffuseColor.rgb, r11WaterShallow * 1.65, r11Riffle);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${profile.light ? 'roughnessFactor = mix(0.53, 0.28 + (1.0-r11DetailEnvelope)*0.10, r11DepthMix) + r11Shimmer * 0.035;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${profile.light ? `vec3 r11WaterBump = mat3(viewMatrix) * vec3(-r11Gradient.x, 0.0, -r11Gradient.y);
        normal = normalize(normal + (gl_FrontFacing ? r11WaterBump : -r11WaterBump));` : ''}`);
  };
  function tick(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    // Preserve phase across wraps and resumes without an ever-growing GPU time.
    const step = Math.min(seconds, .25);
    for (let i = 0; i < phases.length; i++) phases[i].value = modPhase(phases[i].value + step * profile.bands[i].rate);
  }
  return { material, tick, pass: profile.pass, quality: profile.quality, bands: profile.bands.length };
}
