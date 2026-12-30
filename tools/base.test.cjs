const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const base = {};
vm.runInNewContext(fs.readFileSync('transit/DMV/base.js','utf8'),base);

test('512px Leaflet tiles use the correct source zoom and parent',()=>{
  for(const [z,x,y,source,px,py,factor] of [
    [2,1,0,1,1,0,1],[10,146,195,9,146,195,1],
    [15,999,456,14,999,456,1],[19,15999,7301,14,999,456,16]
  ]) {
    const tile=base.sourceTile({x,y,z},14);
    assert.deepEqual([tile.z,tile.x,tile.y,tile.factor],[source,px,py,factor]);
  }
});

test('reuse pending and recent requests, evict old data and retry failures',async()=>{
  const calls=[];
  const load=base.tileCache(async key=>{
    calls.push(key);
    if(key==='bad') throw Error('offline');
    return new Uint8Array(3);
  },6);
  await Promise.all([load('a'),load('a')]);
  for(const key of ['b','a','c','b']) await load(key);
  for(let i=0;i<2;i++) await assert.rejects(load('bad'));
  assert.deepEqual(calls,['a','b','c','b','bad','bad']);
});

test('retry a visible tile once but discard late failures after panning',async()=>{
  const tile={};
  let attempts=0;
  const request=async()=>{
    if(++attempts===1) throw Error('temporarily offline');
    return 'ok';
  };
  assert.equal(await base.readTile(tile,'test',request),'ok');
  assert.equal(attempts,2);
  const stale=await base.readTile(tile,'old',async()=>{
    tile.removed=true;
    throw Error('obsolete');
  });
  assert.equal(stale,undefined);
});

test('pinching scales a canvas from its last painted world position, even after a pan',()=>{
  // Small stand-ins for Leaflet points and DOM writes, in CSS pixels.
  const point=(x,y)=>({x,y,
    multiplyBy:k=>point(x*k,y*k),subtract:p=>point(x-p.x,y-p.y),
    round:()=>point(Math.round(x),Math.round(y))});
  let zoom=10, origin=point(120,190), transform;
  const events={};
  const map={
    getZoom:()=>zoom,getZoomScale:(to,from)=>2**(to-from),
    getPixelOrigin:()=>origin,
    on:(name,fn)=>events[name]=fn
  };
  base.L={DomUtil:{
    setPosition:(_,p)=>transform=[p.x,p.y,1],
    setTransform:(_,p,k)=>transform=[p.x,p.y,k]
  }};
  const surface={style:{}};
  const reset=base.trackCanvasZoom(map,surface);
  reset(point(100,200));
  assert.deepEqual(transform,[-20,10,1]);
  assert.equal(surface.style.transformOrigin,'0 0');
  // Each step is relative to the original paint, not the previous gesture frame.
  zoom=10+Math.log2(1.5); origin=point(160,285);
  events.zoom();
  assert.deepEqual(transform.slice(0,2),[-10,15]);
  assert.ok(Math.abs(transform[2]-1.5)<1e-9);
  zoom=11; origin=point(240,375);
  events.zoom();
  assert.deepEqual(transform,[-40,25,2]);
  zoom=9; origin=point(52,77);
  events.zoom();
  assert.deepEqual(transform,[-2,23,0.5]);
  reset(origin);
  assert.deepEqual(transform,[0,0,1]);
  zoom=10; origin=point(100,150);
  events.zoom();
  assert.deepEqual(transform,[4,4,2]);
  // A padded route canvas starts 32 pixels above and left of the viewport.
  reset(point(68,118));
  assert.deepEqual(transform,[-32,-32,1]);
  zoom=9; origin=point(40,60);
  events.zoom();
  assert.deepEqual(transform,[-6,-1,0.5]);
});
