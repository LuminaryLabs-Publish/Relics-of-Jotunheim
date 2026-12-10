import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { createR11WaterKit, inspectR11Water } from '../src/r11-water-kit.js';

test('five accumulated passes respect their quality caps', () => {
  for (const [quality, expected] of Object.entries({low:[1,2,2,2,2],balanced:[1,2,3,4,4],high:[1,2,3,4,5]})) {
    for (let pass=1; pass<=5; pass++) {
      const kit = createR11WaterKit({quality,pass});
      assert.equal(kit.bands,expected[pass-1]);
      assert.equal(kit.material.depthWrite,true);
      assert.equal(kit.material.transparent,false);
      kit.material.dispose();
    }
  }
  assert.throws(()=>createR11WaterKit({pass:6}),RangeError);
  assert.throws(()=>createR11WaterKit({quality:'maximum'}),RangeError);
  assert.throws(()=>createR11WaterKit({flow:[0,0]}),TypeError);
});

test('world phase matches at neighboring signed patch boundaries', () => {
  for (const ix of [-100,-2,-1,0,1,100]) {
    for (const iz of [-2,1]) {
      const left = inspectR11Water({x:ix*48+48,z:iz*48+25,depth:.56,time:94000});
      const right = inspectR11Water({x:(ix+1)*48,z:iz*48+25,depth:.56,time:94000});
      assert.deepEqual(left,right);
    }
  }
});

test('waves move with current, fade at banks and never move the surface', () => {
  for (let i=0;i<100;i++) {
    const options={x:-50.7+5.95*i,z:1.4+3.58*i,time:i*.243,quality:'high'};
    const dry=inspectR11Water({...options,depth:0}), wet=inspectR11Water({...options,depth:1});
    const coarse=inspectR11Water({...options,depth:1,footprint:10});
    assert.deepEqual(dry.slope.map(v=>Math.abs(v)),[0,0]);
    assert.equal(dry.depthMix,0);
    assert.equal(wet.depthMix,1);
    assert.ok(Math.abs(wet.virtualHeight)<.052);
    assert.ok(Math.hypot(...wet.slope)<=.19+1e-12);
    assert.equal(coarse.virtualHeight,0);
    assert.equal(wet.offsetMeters,0);
    assert.equal(dry.offsetMeters,0);
  }
  const initial = inspectR11Water({x:4,z:5,time:0,pass:1,flow:[1,0]});
  const advanced = inspectR11Water({x:4+1.2*Math.cos(-.27)*.7,z:5+1.2*Math.sin(-.27)*.7,time:.7,pass:1,flow:[1,0]});
  assert.ok(Math.abs(initial.virtualHeight-advanced.virtualHeight)<1e-10);
});

test('patches built-in Three shader without modifying vertex transform; quality keys and phase isolation', () => {
  const compile = kit => {
    const target={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    kit.material.onBeforeCompile(target);
    return target;
  };
  const flat=createR11WaterKit({pass:1}), depth=createR11WaterKit({pass:5,quality:'high',depthAttribute:true});
  const a=compile(flat), b=compile(depth);
  assert.ok(a.vertexShader.includes('#include <project_vertex>'));
  assert.ok(!a.vertexShader.includes('attribute float riverDepth'));
  assert.ok(b.vertexShader.includes('attribute float riverDepth'));
  assert.ok(b.fragmentShader.includes('fwidth'));
  assert.ok(b.fragmentShader.includes('normalize(normal +'));
  assert.notEqual(flat.material.customProgramCacheKey(),depth.material.customProgramCacheKey());
  depth.tick(10000);
  assert.ok(b.uniforms.r11WaterPhase0.value>0&&b.uniforms.r11WaterPhase0.value<1);
  assert.equal(a.uniforms.r11WaterPhase0.value,0);
  for(let i=0;i<1000;i++) depth.tick(.015);
  assert.ok(b.uniforms.r11WaterPhase4.value>=0&&b.uniforms.r11WaterPhase4.value<2*Math.PI);
});
