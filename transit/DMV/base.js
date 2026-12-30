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
function overview(data) {
  const paths={};
  for(const key of Object.keys(baseStyles)) {
    const path=paths[key]=new Path2D();
    for(const line of data[key]) {
      path.moveTo(line[0],line[1]);
      for(let i=2;i<line.length;i+=2) path.lineTo(line[i],line[i+1]);
    }
  }
  const layer=L.gridLayer({tileSize:512,maxNativeZoom:12,keepBuffer:1});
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
async function streets() {
  const [{VectorTile},{default:Pbf},source]=await Promise.all([
    import('https://esm.sh/@mapbox/vector-tile@2.0.4?bundle'),
    import('https://esm.sh/pbf@4.0.1?bundle'),
    fetch('https://tiles.openfreemap.org/planet').then(r=>r.json())
  ]);
  const layer=L.gridLayer({tileSize:512,minZoom:13,maxNativeZoom:19,keepBuffer:1,updateWhenIdle:true});
  layer.createTile=(coords,done)=>{
    const tile=document.createElement('canvas');
    tile.width=tile.height=1024;
    const ctx=tile.getContext('2d');
    ctx.scale(2,2);
    const factor=2**Math.max(0,coords.z-15);
    const parent={x:Math.floor(coords.x/factor),y:Math.floor(coords.y/factor),z:Math.min(14,coords.z-1)};
    fetch(L.Util.template(source.tiles[0],parent))
      .then(r=>{if(!r.ok) throw Error('Tile unavailable');return r.arrayBuffer();})
      .then(buffer=>{
        const layers=new VectorTile(new Pbf(new Uint8Array(buffer))).layers;
        ctx.translate(-512*(coords.x%factor),-512*(coords.y%factor));
        const paths={}, labels=[];
        for(const key of [...Object.keys(baseStyles),'transportation_name','building']) {
          const features=layers[key];
          if(!features) continue;
          const path=paths[key]=new Path2D();
          const unit=512*factor/features.extent;
          for(let i=0;i<features.length;i++) {
            const f=features.feature(i);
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
        ctx.fillStyle='#eceeea';ctx.fillRect(0,0,512*factor,512*factor);
        drawBase(ctx,paths,1.8);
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
      }).catch(error=>done(error,tile));
    return tile;
  };
  return layer;
}
