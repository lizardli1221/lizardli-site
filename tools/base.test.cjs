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
