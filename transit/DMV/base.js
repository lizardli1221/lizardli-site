// The bundled overview uses OpenFreeMap z9 coordinates relative to tile 146/195.
// © OpenStreetMap contributors, ODbL. Detailed streets load only at high zoom.
const baseStyles = {
  landcover:['#e2eddf'],park:['#d6e9d7'],water:['#b5d8ed'],waterway:[null,'#b5d8ed',1.5],
  transportation:[null,'#fff',1.6],boundary:[null,'#a7aeb8',1]
};
function drawBase(ctx, paths, units) {
  for(const [key,[fill,stroke,width]] of Object.entries(baseStyles)) {
    const path=paths[key];
    if(!path) continue;
    if(fill) {ctx.fillStyle=fill;ctx.fill(path);}
    if(stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=width*units;
      if(key==='boundary') ctx.setLineDash([5*units,4*units]);
      ctx.stroke(path);
      ctx.setLineDash([]);
    }
  }
}
function overview(data,bounds) {
  const paths={};
  for(const key of Object.keys(baseStyles)) {
    const path=paths[key]=new Path2D();
    for(const line of data[key]) {
      path.moveTo(line[0],line[1]);
      for(let i=2;i<line.length;i+=2) path.lineTo(line[i],line[i+1]);
    }
  }
  const layer=L.gridLayer({tileSize:512,minZoom:7,maxNativeZoom:12,keepBuffer:1,bounds,zIndex:1});
  layer.createTile=({x,y,z})=>{
    const tile=document.createElement('canvas');
    tile.width=tile.height=1024;
    const ctx=tile.getContext('2d');
    const unit=2**(13-z);
    const left=x*512*unit-146*4096, top=y*512*unit-195*4096;
    ctx.scale(2,2);
    ctx.fillStyle='#f0f1ef';
    ctx.fillRect(0,0,512,512);
    ctx.save();
    ctx.scale(1/unit,1/unit);
    ctx.translate(-left,-top);
    drawBase(ctx,paths,unit);
    ctx.restore();
    ctx.textAlign='center';
    ctx.lineWidth=3;
    ctx.strokeStyle='#f5f6f4';
    ctx.fillStyle='#808c93';
    for(const [px,py,name,rank] of data.place) {
      if(rank>z*2-5) continue;
      const tx=(px-left)/unit, ty=(py-top)/unit;
      ctx.font=rank<6?'600 18px Arial':'500 12px Arial';
      ctx.strokeText(name,tx,ty);
      ctx.fillText(name,tx,ty);
    }
    return tile;
  };
  return layer;
}
// Leaflet uses a 256px world at zoom zero. Our 512px tiles are one
// zoom lower. At street level several canvases share one source tile.
function sourceTile({x,y,z},maxZoom) {
  const factor=2**Math.max(0,z-1-maxZoom);
  return {x:Math.floor(x/factor),y:Math.floor(y/factor),z:Math.min(maxZoom,z-1),factor};
}

// Keep a small LRU on top of the browser's HTTP cache. Store bytes, not
// canvases or decoded geometry. A rejected download must be retryable.
function tileCache(download,limit=12*1024*1024) {
  const recent=new Map(), pending=new Map();
  let size=0;
  return async url=>{
    if(recent.has(url)) {
      const bytes=recent.get(url);
      recent.delete(url);
      recent.set(url,bytes);
      return bytes;
    }
    if(!pending.has(url)) {
      const request=download(url).then(bytes=>{
        size+=bytes.byteLength;
        recent.set(url,bytes);
        while(size>limit||recent.size>128) {
          const oldest=recent.keys().next().value;
          size-=recent.get(oldest).byteLength;
          recent.delete(oldest);
        }
        return bytes;
      }).finally(()=>pending.delete(url));
      pending.set(url,request);
    }
    return pending.get(url);
  };
}

const tileBytes=tileCache(async url=>{
  const response=await fetch(url);
  if(!response.ok) throw Error('Tile unavailable');
  return new Uint8Array(await response.arrayBuffer());
});

async function readTile(tile,url,load=tileBytes) {
  try {
    return await load(url);
  } catch {
    if(!tile.removed) return load(url);
  }
}

// Match Leaflet's tile transforms between full paints. Anchor the top-left
// world pixel of each canvas, including any padding and prior pan offset.
function trackCanvasZoom(map,surface) {
  let paintedZoom, topLeft;
  surface.style.transformOrigin='0 0';
  map.on('zoom',()=>{
    if(!topLeft) return;
    const scale=map.getZoomScale(map.getZoom(),paintedZoom);
    const offset=topLeft.multiplyBy(scale).subtract(map.getPixelOrigin()).round();
    L.DomUtil.setTransform(surface,offset,scale);
  });
  return function reset(origin) {
    paintedZoom=map.getZoom();
    topLeft=origin;
    L.DomUtil.setPosition(surface,topLeft.subtract(map.getPixelOrigin()));
  };
}

// Draw place names on a shared surface so labels can cross tile edges.
function placeLabels(map,layer) {
  const surface=L.DomUtil.create('canvas','leaflet-zoom-hide',map.getPanes().tilePane);
  const resetLabels=trackCanvasZoom(map,surface);
  Object.assign(surface.style,{position:'absolute',pointerEvents:'none',zIndex:3});
  const places=new Map();
  let frame;
  function schedule() {
    if(!frame) frame=requestAnimationFrame(paint);
  }
  function paint() {
    frame=null;
    const z=map.getZoom();
    if(!Number.isInteger(z)) return; // Keep the last labels during a pinch.
    surface.hidden=z>12;
    if(surface.hidden) return;
    const {x:w,y:h}=map.getSize(), scale=Math.min(devicePixelRatio,2);
    surface.width=w*scale;
    surface.height=h*scale;
    surface.style.width=w+'px';
    surface.style.height=h+'px';
    const ctx=surface.getContext('2d'), origin=map.getPixelBounds().min;
    resetLabels(origin);
    ctx.scale(scale,scale);
    ctx.textAlign='center';
    ctx.lineWidth=3;
    ctx.lineJoin='round';
    ctx.strokeStyle='#f5f6f4';
    ctx.fillStyle='#667780';
    const labels=[], boxes=[];
    for(const [tile,coords] of places) {
      if(coords.z!==z) continue;
      const dx=coords.x*512-origin.x, dy=coords.y*512-origin.y;
      for(const [px,py,name,rank] of tile.places) {
        const x=px+dx,y=py+dy;
        if(x>=-50&&x<w+50&&y>=0&&y<h+10) labels.push({x,y,name,rank});
      }
    }
    labels.sort((a,b)=>a.rank-b.rank);
    for(const {x,y,name,rank} of labels) {
      ctx.font=rank<4?'600 15px Arial':'500 12px Arial';
      const half=ctx.measureText(name).width/2+6;
      if(boxes.some(b=>Math.abs(b.y-y)<19&&Math.abs(b.x-x)<half+b.half)) continue;
      boxes.push({x,y,half});
      ctx.strokeText(name,x,y);
      ctx.fillText(name,x,y);
    }
  }
  layer.on('tileload',({tile,coords})=>{
    if(tile.places?.length) { places.set(tile,coords); schedule(); }
  });
  layer.on('tileunload',({tile})=>{
    tile.removed=true;
    if(places.delete(tile)) schedule();
  });
  map.on('moveend resize',schedule);
}

function readPlaces(features,z) {
  const places=[];
  if(!features||z>12) return places;
  for(let i=0;i<features.length;i++) {
    const f=features.feature(i);
    const {'name:en':english,name,rank=10,class:kind}=f.properties;
    if(!name&&!english) continue;
    if(z<5&&kind!=='country') continue;
    if(kind==='continent'||(z>=8&&kind==='country')) continue;
    if(z<10&&['suburb','neighbourhood','village','hamlet'].includes(kind)) continue;
    const p=f.loadGeometry()[0][0];
    if(p.x<0||p.y<0||p.x>=features.extent||p.y>=features.extent) continue;
    places.push([p.x*512/features.extent,p.y*512/features.extent,english||name,rank]);
  }
  return places;
}

function installBasemap(map) {
  const regionBounds=L.latLngBounds([38.715,-77.781],[39.62,-76.425]);
  let fallback,loading=false,layer,lastWarning=0;
  function warn() {
    if(Date.now()-lastWarning>30000) {
      lastWarning=Date.now();
      notify(t('streetError'));
    }
  }
  function preview() {
    if(fallback||map.getZoom()<7||!regionBounds.intersects(map.getBounds())) return;
    fallback=Promise.resolve(window.regionData||fetch('region.json').then(r=>r.json()))
      .then(data=>overview(data,regionBounds).addTo(map))
      .catch(()=>{fallback=null;});
  }
  async function load() {
    preview();
    if(loading||layer) return;
    loading=true;
    try {
      layer=await worldTiles();
      placeLabels(map,layer);
      layer.on('tileerror',warn);
      layer.addTo(map);
    } catch {
      layer=null;
      warn();
    } finally {
      loading=false;
    }
  }
  map.on('moveend',load);
  window.addEventListener('online',()=>layer?layer.redraw():load());
  load();
}


async function worldTiles() {
  const [{VectorTile},{default:Pbf},source]=await Promise.all([
    import('https://esm.sh/@mapbox/vector-tile@2.0.4?bundle'),
    import('https://esm.sh/pbf@4.0.1?bundle'),
    fetch('https://tiles.openfreemap.org/planet').then(r=>r.json())
  ]);
  const layer=L.gridLayer({tileSize:512,minZoom:2,maxZoom:19,zIndex:2,keepBuffer:1,updateWhenIdle:true});
  layer.createTile=(coords,done)=>{
    const tile=document.createElement('canvas');
    tile.width=tile.height=1024;
    const ctx=tile.getContext('2d');
    ctx.scale(2,2);
    const parent=sourceTile(coords,source.maxzoom);
    const {factor}=parent;
    const detailed=coords.z>=13;
    readTile(tile,L.Util.template(source.tiles[0],parent))
      .then(bytes=>{
        if(tile.removed) return;
        const layers=new VectorTile(new Pbf(bytes)).layers;
        tile.places=readPlaces(layers.place,coords.z);
        ctx.translate(-512*(coords.x%factor),-512*(coords.y%factor));
        const paths={}, labels=[];
        for(const key of [...Object.keys(baseStyles),'transportation_name','building']) {
          if(!detailed&&(key==='building'||key==='transportation_name')) continue;
          const features=layers[key];
          if(!features) continue;
          const path=paths[key]=new Path2D();
          const unit=512*factor/features.extent;
          for(let i=0;i<features.length;i++) {
            const f=features.feature(i);
            if(key==='boundary'&&coords.z<6&&f.properties.admin_level>2) continue;
            if(key==='transportation'&&['rail','path'].includes(f.properties.class)) continue;
            for(const line of f.loadGeometry()) {
              if(key==='transportation_name') {
                const start=line[0],end=line.at(-1);
                const name=f.properties.name;
                if(!name||Math.hypot(end.x-start.x,end.y-start.y)*unit<name.length*6+12) continue;
                const mid=line[Math.floor(line.length/2)];
                const x=line.length===2?(start.x+end.x)/2:mid.x;
                const y=line.length===2?(start.y+end.y)/2:mid.y;
                labels.push([name,x*unit,y*unit,Math.atan((end.y-start.y)/(end.x-start.x))]);
              } else {
                path.moveTo(line[0].x*unit,line[0].y*unit);
                for(const p of line) path.lineTo(p.x*unit,p.y*unit);
              }
            }
          }
        }
        ctx.fillStyle=detailed?'#eceeea':'#f0f1ef';ctx.fillRect(0,0,512*factor,512*factor);
        drawBase(ctx,paths,detailed?1.8:coords.z<9?0.65:1);
        if(paths.building) {ctx.fillStyle='#dadeda';ctx.fill(paths.building);}
        ctx.textAlign='center';
        ctx.font='11px Arial';
        ctx.fillStyle='#687782';ctx.strokeStyle='white';ctx.lineWidth=3;
        const placed=[];
        for(const [name,x,y,angle] of labels) {
          if(placed.some(([a,b])=>Math.hypot(a-x,b-y)<65)) continue;
          placed.push([x,y]);
          ctx.save();ctx.translate(x,y);ctx.rotate(angle);
          ctx.strokeText(name,0,3);ctx.fillText(name,0,3);ctx.restore();
        }
        done(null,tile);
      }).catch(error=>{if(!tile.removed) done(error,tile);});
    return tile;
  };
  return layer;
}
