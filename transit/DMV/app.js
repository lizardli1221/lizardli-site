'use strict';
const $ = id => document.getElementById(id);
const mobile = matchMedia('(max-width:760px)');
const icons = {
  locate:'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  feedback:'M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4V5q0-2 1-2 M8 8h9 M8 13h6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  lens:'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v5 M12 7v.5',
  layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  share:'M9 8l3-4 3 4 M12 4v11 M7 11H4v10h16V11h-3',
  home:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  rail:'M5 16V6q0-3 3-3h8q3 0 3 3v10q0 2-2 2H7q-2 0-2-2 M5 11h14 M8 15h.3 M16 15h.3 M9 18l-3 3 M15 18l3 3',
  bus:'M4 18V6q0-3 3-3h10q3 0 3 3v12H4 M4 12h16 M7 15h.3 M17 15h.3 M6 18v3 M18 18v3 M4 7h16',
  next:'M9 6l6 6-6 6',back:'M20 12H4l7-7 M4 12l7 7',
  reverse:'M3 8h18l-5-5 M21 16H3l5 5',
  pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
};
const icon = (name,size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
for (const id of ['locate','feedback','lens','info','home','share','layers']) $(id).insertAdjacentHTML('afterbegin', icon(id));
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const modes = ['all','rail','train','bus'];
const colors = {rail:'#195ec9',marc:'#81469a',vre:'#20508c',bus:'#0083b6',rideon:'#188265',thebus:'#b44b58',fairfax:'#b35b16',art:'#60852f',dash:'#1365b4',cue:'#226c55',commuter:'#824584',loudoun:'#396387',omni:'#2d7479',frederick:'#aa5829',rta:'#507539',vrt:'#5853a3',vango:'#b24a46',calvert:'#247d67'};
function routeTitle(r) {
  if (r.key==='rail') return language==='en' ? t(r.code) : r.name+' Line · '+t(r.code);
  return r.title;
}
const routes = [], stations = [], byId = new Map();
let network, map, mode='all', agency='', full=false, selected=null, place=null, variant=0;
let boardingStop=null, mappedTrip=null;
let visible=[], query='', toastTimer, previousView;
const view = () => [map.getCenter(),map.getZoom()];
function notify(message) {
  $('note').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('note').textContent='', 2600);
}
function sheet(state='') {
  document.body.className = mobile.matches ? state : '';
  map.invalidateSize({pan:true,animate:false});
}
function prepare() {
  for (const [key,feed] of Object.entries(network)) {
    const type = ['rail','metro','light'].includes(key) ? 'rail' : ['marc','vre'].includes(key) ? 'train' : 'bus';
    for (const [id,[name,lat,lon]] of Object.entries(feed.stops)) {
      const point = {id:key+':'+id,name,ll:L.latLng(lat,lon),routes:new Set(),key,type,search:normalize(name)};
      byId.set('s'+point.id,point);
      stations.push(point);
    }
    for (const r of feed.routes) {
      r.key=key;
      r.id=key+':'+r.id;
      r.type=type;
      r.operator=feed.name;
      r.bike=riderPolicy(r).bike;
      const useFeedColor=type==='rail'||!colors[key];
      r.paint=useFeedColor&&/^[0-9a-f]{6}$/i.test(r.color) ? '#'+r.color : colors[key]||'#206799';
      r.title=r.name||r.code;
      if(key==='rail') r.title=r.name+' Line';
      if(key==='metro'||key==='light') r.title=feed.name;
      if(r.code.startsWith('CityLink ')) r.title=r.code+' · '+r.name;
      if (key==='marc') r.title=r.name.split(' - ')[0].toLowerCase().replace(/^./,s=>s.toUpperCase())+' Line';
      r.search=normalize([r.operator,r.code,r.name,r.title,key==='rail'?messages[r.code].join(' '):'',key==='rail'||key==='bus'?'WMATA':''].join(' '));
      for (const v of r.variants) {
        v.stops=v.stops.map(id=>byId.get('s'+key+':'+id));
        for (const stop of v.stops) stop.routes.add(r);
        const identity=v.dir+'|'+v.stops.map(s=>s.id).join('|');
        let hash=0;
        for(const char of identity) hash=(Math.imul(hash,31)+char.charCodeAt(0))|0;
        v.token=hash.toString(36);
        v.start=v.stops[0].name;
        v.end=v.stops.at(-1).name;
        v.encoded=feed.paths[v.path];
      }
      routes.push(r);
      byId.set('r'+r.id,r);
    }
  }
  const order=Object.keys(network);
  routes.sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key) || (a.type==='rail' ?
    'RBOYGS'.indexOf(a.code)-'RBOYGS'.indexOf(b.code) : a.code.localeCompare(b.code,'en',{numeric:true})));
}
function badge(r) {
  const round=r.type==='rail';
  const railCode={metro:'M',light:'LR'};
  const short=r.code.replace(/^CityLink /,'').replace(/ Route$/,'');
  const code=railCode[r.key]||(r.type==='train'?r.operator:short.length>8?t('bus'):short);
  const [red,green,blue]=r.paint.slice(1).match(/../g).map(hex=>parseInt(hex,16));
  const light=red*0.299+green*0.587+blue*0.114>151;
  return `<span class="badge ${round?'round':''}" style="--color:${r.paint};color:${light?'#14283b':'white'}">${escapeText(code)}</span>`;
}
function routeRow(r,transfer=false) {
  const v=r.variants[0];
  const subtitle=(r.bike==="limited"?"⚠ "+t("limited")+" · ":"")+(r.type==='bus'?r.operator+' · '+t('stopCount',v.stops.length):v.start+' ↔ '+v.end);
  return `<button class="row route ${transfer?'transfer':''}" data-route="${routes.indexOf(r)}">${badge(r)}<span><b>${escapeText(routeTitle(r))}</b><small>${escapeText(subtitle)}</small></span>${icon('next',16)}</button>`;
}
function heading(text,n,type) {
  return `<h3>${icon(type==='bus'?'bus':type==='station'?'pin':'rail',16)}${escapeText(text)}<small>${n}</small></h3>`;
}
function listRoutes() {
  query=normalize($('search').value);
  visible=routes.filter(r=>allowed(r)&&(mode==='all'||r.type===mode)&&(!agency||agency===r.key));
  let matches=visible.filter(r=>r.search.includes(query)||normalize(r.operator+r.code).includes(query));
  let html='';
  if(query) {
    const set=new Set(visible);
    const found=stations.filter(s=>s.search.includes(query)&&[...s.routes].some(r=>set.has(r)));
    found.sort((a,b)=>a.search.indexOf(query)-b.search.indexOf(query));
    matches.sort((a,b)=>Number(normalize(b.code)===query)-Number(normalize(a.code)===query));
    $('total').textContent=t('routeCount',matches.length)+' · '+t('stopCount',found.length);
    html=matches.slice(0,60).map(r=>routeRow(r)).join('');
    if(found.length) html+=heading(t('stops'),found.length,'station');
    for(const s of found.slice(0,80)) {
      html+=`<button class="row station" data-point="${stations.indexOf(s)}">${icon('pin')}<span><b>${escapeText(s.name)}</b><small>${escapeText(network[s.key].name)} · ${t('routeCount',[...s.routes].filter(allowed).length)}</small></span>${icon('next',16)}</button>`;
    }
    if(matches.length>60||found.length>80) html+=`<p class="empty">${t('more')}</p>`;
  } else {
    $('total').textContent=t('routeCount',visible.length);
    for(const [key,feed] of Object.entries(network)) {
      const group=visible.filter(r=>r.key===key);
      if(group.length) html+=heading(feed.name,group.length,group[0].type)+group.map(r=>routeRow(r)).join('');
    }
  }
  $('list').innerHTML=html||`<p class="empty">${t('empty')}</p>`;
  $('list').scrollTop=0;
}
function filters() {
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.classList.toggle('active',b.dataset.mode===mode);
    b.setAttribute('aria-pressed',b.dataset.mode===mode);
  }
  $('agency').replaceChildren(new Option(t('agencies'),''));
  for(const [key,f] of Object.entries(network)) {
    if(routes.some(r=>allowed(r)&&r.key===key&&(mode==='all'||r.type===mode))) $('agency').add(new Option(f.name,key));
  }
  $('agency').value=agency;
  agency=$('agency').value;
  listRoutes();
}
function details(html) {
  $('browse').hidden=true;
  $('details').hidden=false;
  $('details').innerHTML='<button id="back">'+icon('back',16)+(place&&selected?t('backRoute'):t('backList'))+'</button>'+html;
  $('back').onclick=back;
}
function openRoute(r,index=0,fit=true) {
  if(!selected&&!place) previousView=view();
  if(place||selected!==r) boardingStop=place;
  if(mappedTrip && (mappedTrip.route!==r || mappedTrip.index!==index)) mappedTrip=null;
  place=null;
  selected=r;
  variant=r.variants[index]?index:0;
  const v=r.variants[variant];
  sheet();
  details(`<div class="summary">${badge(r)}<div><h2>${escapeText(routeTitle(r))}</h2><div class="muted">${r.operator} · ${t('stopCount',v.stops.length)}${v.encoded?'':' · '+t('approx')}</div></div></div>
    ${riderRow(r)}
    <div class="direction"><button id="pattern"><span><small>${mappedTrip?escapeText(mappedTrip.date+' · '+mappedTrip.name):t('chooseTrip')}</small><b>${escapeText(stopLabel(r,v.start))} → ${escapeText(stopLabel(r,v.end))}</b></span>${icon('next',14)}</button><button id="reverse" aria-label="${t('reverse')}" title="${t('reverse')}">${icon('reverse')}</button></div>
    <div class="scroll" style="--color:${r.paint}">${v.stops.map((s,i)=>`<button class="stop" data-stop="${i}"><span>${escapeText(s.name)}</span>${mappedTrip?'<time>'+mappedTrip.times[i]+'</time>':''}</button>`).join('')}</div>`);
  const actions=document.createElement('div');
  actions.className='routeActions';
  actions.innerHTML='<button id="times">'+icon('clock',16)+t('timetable')+'</button>';
  $('details').prepend(actions);
  actions.prepend($('back'));
  $('times').onclick=()=>showTimes(r,variant);
  $('rider').onclick=()=>showPolicy(r);
  $('pattern').onclick=$('times').onclick;
  const opposite=r.variants.filter(p=>p.dir!==v.dir);
  $('reverse').hidden=!opposite.length;
  $('reverse').onclick=()=>{
    const score=p=>p.stops[0].ll.distanceTo(v.stops.at(-1).ll)+p.stops.at(-1).ll.distanceTo(v.stops[0].ll);
    opposite.sort((a,b)=>score(a)-score(b));
    openRoute(r,r.variants.indexOf(opposite[0]));
  };
  if(fit) map.fitBounds(v.stops.map(s=>s.ll),{padding:[46,60],maxZoom:15,animate:false});
  draw();
}
function openStop(s,center=true) {
  if(!selected&&!place) previousView=view();
  place=s;
  sheet();
  const nearby=new Map();
  for (const other of stations) {
    if(Math.abs(other.ll.lat-s.ll.lat)>.003) continue;
    const distance=s.ll.distanceTo(other.ll);
    if(distance<=300) for(const r of other.routes) {
      if(allowed(r)&&!s.routes.has(r)&&(!nearby.has(r)||distance<nearby.get(r).distance)) nearby.set(r,{distance,other});
    }
  }
  let html=`<div class="summary">${icon('pin',24)}<div><h2>${escapeText(s.name)}</h2><div class="muted">${network[s.key].name}</div></div></div><div class="scroll">${heading(t('serving'),[...s.routes].filter(allowed).length,s.type)}`;
  for(const r of s.routes) if(allowed(r)) html+=routeRow(r,true);
  if(nearby.size) html+=heading(t('nearby'),nearby.size,'station');
  for(const [r,{distance,other}] of [...nearby].sort((a,b)=>a[1].distance-b[1].distance)) {
    html+=`<button class="row" data-point="${stations.indexOf(other)}">${badge(r)}<span><b>${escapeText(other.name)}</b><small>${r.operator} · ${Math.round(distance)} m</small></span>${icon('next',16)}</button>`;
  }
  details(html+'</div>');
  if(center) map.setView(s.ll,Math.max(16,map.getZoom()),{animate:false});
  draw();
}
function back() {
  if(place&&selected) return openRoute(selected,variant);
  selected=place=mappedTrip=null;
  $('browse').hidden=false;
  $('details').hidden=true;
  $('search').value='';
  sheet();
  filters();
  if(previousView) map.setView(...previousView,{animate:false});
  draw();
}
document.querySelector('aside').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  const {mode:next,route,point,stop}=b.dataset;
  if(next) {mode=next;agency='';filters();draw();}
  if(route!==undefined) {
    const r=routes[route];
    openRoute(r,place?r.variants.findIndex(v=>v.stops.includes(place)):0);
  }
  if(point!==undefined) openStop(stations[point]);
  if(stop!==undefined) openStop(selected.variants[variant].stops[stop]);
};

const canvas=document.createElement('canvas');
const ctx=canvas.getContext('2d');
let dots=[], strokes=[], resetRoutes;
function decode(encoded) {
  const points=[];
  let offset=0, lat=0, lon=0;
  function next() {
    let bits=0, shift=0, part;
    do {
      part=encoded.charCodeAt(offset++)-63;
      bits|=(part&31)<<shift;
      shift+=5;
    } while(part>=32);
    return (bits>>>1)^-(bits&1);
  }
  while(offset<encoded.length) {
    lat+=next();
    lon+=next();
    points.push(map.project([lat/1e5,lon/1e5],0));
  }
  return points;
}
function geometry(v) {
  if(!v.points) {
    v.points=v.encoded?decode(v.encoded):v.stops.map(s=>map.project(s.ll,0));
    v.bounds=L.bounds(v.points);
  }
  return v.points;
}
// Use a single segment per shared station pair at regional zooms.
// Alternate the line colours along it so the last line cannot obscure the rest.
function sharedTracks(strokes,zoom,origin) {
  const segments=new Map();
  for(const {r,v} of strokes) {
    if(r.type!=='rail') continue;
    if(!v.indices) {
      v.indices=v.stops.map(stop=>{
        const center=map.project(stop.ll,0);
        let distance=Infinity,index=0;
        v.points.forEach((p,i)=>{
          const d=p.distanceTo(center);
          if(d<distance) {index=i;distance=d;}
        });
        return index;
      });
    }
    for(let i=1;i<v.stops.length;i++) {
      const key=[v.stops[i-1].id,v.stops[i].id].sort().join('/');
      if(!segments.has(key)) segments.set(key,{v,i,colors:new Set()});
      segments.get(key).colors.add(r.paint);
    }
  }
  ctx.save();
  ctx.lineCap='butt';
  ctx.lineWidth=5;
  for(const {v,i,colors} of segments.values()) {
    if(colors.size<2) continue;
    const path=new Path2D();
    const [a,b]=[v.indices[i-1],v.indices[i]].sort((a,b)=>a-b);
    for(let j=a;j<=b;j++) {
      const p=v.points[j];
      path.lineTo(p.x*zoom-origin.x,p.y*zoom-origin.y);
    }
    ctx.setLineDash([10,10*(colors.size-1)]);
    [...colors].forEach((color,k)=>{
      ctx.strokeStyle=color;
      ctx.lineDashOffset=-10*k;
      ctx.stroke(path);
    });
  }
  ctx.restore();
}
function draw() {
  const z=map.getZoom(), size=map.getSize(), zoom=2**z;
  const scale=Math.min(devicePixelRatio,2);
  // Include nearby tracks as a pinch reveals more of the map. Keep paths
  // and hit targets in viewport coordinates and cap the extra canvas area.
  const pad=L.Browser.touch?Math.min(256,Math.ceil(Math.min(size.x,size.y)/2)):0;
  const origin=map.getPixelBounds().min;
  const topLeft=origin.subtract([pad,pad]), extent=size.add([2*pad,2*pad]);
  const bounds=L.bounds(topLeft.divideBy(zoom),topLeft.add(extent).divideBy(zoom));
  canvas.width=extent.x*scale;
  canvas.height=extent.y*scale;
  canvas.style.width=extent.x+'px';
  canvas.style.height=extent.y+'px';
  resetRoutes(topLeft);
  ctx.scale(scale,scale);
  ctx.translate(pad,pad);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  dots=[];
  strokes=[];
  if(z<7) {
    saveView();
    return;
  }
  const stops=new Set();
  const active=place?[...place.routes].filter(allowed):selected?[selected]:visible;
  const focus=selected||place;
  const showBus=full||agency||mode==='bus'||z>=13||focus;
  const ordered=active.filter(r=>r.type!=='bus'||showBus||
    (z>=12&&['baltbus','ccc','towson'].includes(r.key))).reverse();
  for(const r of ordered) {
    const metro=r.type==='rail', bus=r.type==='bus';
    const variants=place?r.variants.filter(v=>v.stops.includes(place)):selected?[r.variants[variant]]:r.variants;
    const paths=new Set();
    for(const v of variants) {
      if(!bus||z>=15||focus) for(const s of v.stops) stops.add(s);
      if(paths.has(v.path)&&v.encoded) continue;
      paths.add(v.path);
      const points=geometry(v);
      if(!bounds.intersects(v.bounds)) continue;
      const path=new Path2D();
      let x0=-Infinity,y0=-Infinity;
      for(const p of points) {
        const x=p.x*zoom-origin.x, y=p.y*zoom-origin.y;
        if(Math.abs(x-x0)+Math.abs(y-y0)<1) continue;
        path.lineTo(x,y);
        x0=x;y0=y;
      }
      strokes.push({r,v,path,approx:!v.encoded,weight:focus?5:metro?5:bus?(z<13?1.3:2.6):3.1});
    }
  }
  for(const {r,path,weight,approx} of strokes) {
    ctx.setLineDash(approx?[7,6]:[]);
    if(r.type!=='bus'||focus) {
      ctx.lineWidth=weight+2.8;
      ctx.strokeStyle='#ffffffdc';
      ctx.stroke(path);
    }
    ctx.lineWidth=weight;
    ctx.strokeStyle=r.paint;
    ctx.globalAlpha=r.type==='bus'&&!focus?0.6:1;
    ctx.stroke(path);
    ctx.globalAlpha=1;
  }
  ctx.setLineDash([]);
  if(!focus&&z<=13) sharedTracks(strokes,zoom,origin);
  const cells=new Set(), labels=[];
  for(const s of [...stops].reverse()) {
    const {x,y}=map.latLngToContainerPoint(s.ll);
    if(x< -pad||x>size.x+pad||y< -pad||y>size.y+pad) continue;
    const cell=Math.round(x/8)+','+Math.round(y/8);
    if(cells.has(cell)&&s!==place) continue;
    cells.add(cell);
    dots.push({x,y,s});
    const radius=s===place?7:focus||s.routes.size>1?4.5:z>=11?3.3:2.2;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,2*Math.PI);
    ctx.fillStyle=s===place?'#1563de':'white';
    ctx.fill();
    ctx.lineWidth=s===place?3:1.6;
    ctx.strokeStyle=s===place?'white':'#22374c';
    ctx.stroke();
    if(s===place||z>=16||(focus&&z>=13)||(s.type!=='bus'&&(z>=12||s.routes.size>=2||s.type==='train'))) labels.push({s,x:x+8,y:y+4});
  }
  if(place) {
    const {x,y}=map.latLngToContainerPoint(place.ll);
    ctx.beginPath();ctx.arc(x,y,13,0,2*Math.PI);
    ctx.fillStyle='#1963de3a';ctx.fill();
  }
  const boxes=[];
  ctx.font='600 11.5px Arial, sans-serif';
  ctx.strokeStyle='white';
  ctx.fillStyle='#23374b';
  ctx.lineWidth=3.6;
  labels.sort((a,b)=>Number(b.s===place)-Number(a.s===place)||b.s.routes.size-a.s.routes.size);
  for(const {s,x,y} of labels) {
    const name=s.name.replace(/ MARC.*$/,'');
    const right=x+ctx.measureText(name).width;
    if(right>size.x+pad||boxes.some(b=>x<b.right+9&&right>b.x-9&&Math.abs(y-b.y)<17)) continue;
    boxes.push({x,right,y});
    ctx.strokeText(name,x,y);
    ctx.fillText(name,x,y);
  }
  saveView();
}
function hit({x,y}) {
  let best, distance=mobile.matches?16:10;
  for(const point of dots) {
    const delta=Math.hypot(x-point.x,y-point.y);
    if(delta<distance) {best=point.s;distance=delta;}
  }
  if(best) return best;
  ctx.save();
  ctx.resetTransform();
  ctx.lineWidth=mobile.matches?15:10;
  for(let i=strokes.length-1;i>=0;i--) {
    if(ctx.isPointInStroke(strokes[i].path,x,y)) {best=strokes[i];break;}
  }
  ctx.restore();
  return best;
}
function saveView() {
  const center=map.getCenter().wrap();
  const params=new URLSearchParams({view:[center.lat.toFixed(5),center.lng.toFixed(5),map.getZoom()].join(','),mode});
  if(userDot) params.delete('view');
  if(bikesOnly) params.set('bike','1');
  if(agency) params.set('agency',agency);
  if(full) params.set('all','1');
  if(selected) {params.set('route',selected.id);params.set('v',selected.variants[variant].token);}
  if(place) params.set('stop',place.id);
  history.replaceState(null,'','#'+params);
}
function home() {
  map.setView([38.915,-77.043],mobile.matches?10:11,{animate:false});
}
function start(data) {
  network=data;
  prepare();
  const hash=new URLSearchParams(location.hash.slice(1));
  map=L.map('map',{zoomControl:false,zoomAnimation:false,minZoom:2,maxZoom:19,worldCopyJump:true,maxBounds:[[-85.05113,-540],[85.05113,540]],attributionControl:false});
  L.control.attribution({prefix:false}).addTo(map);
  map.attributionControl.addAttribution('<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
  canvas.style.pointerEvents='none';
  map.getPanes().overlayPane.appendChild(canvas);
  resetRoutes=trackCanvasZoom(map,canvas);
  home();
  previousView=view();
  const [lat,lon,z]=(hash.get('view')||'').split(',').map(Number);
  if(Math.abs(lat)<=85.05113&&Math.abs(lon)<=180&&Number.isInteger(z)) map.setView([lat,lon],z);
  if(modes.includes(hash.get('mode'))) mode=hash.get('mode');
  if(Object.hasOwn(network,hash.get('agency'))) agency=hash.get('agency');
  full=hash.has('all');
  $('layers').setAttribute('aria-pressed',full);
  setupFeatures(hash);
  filters();
  const route=byId.get('r'+hash.get('route'));
  const stop=byId.get('s'+hash.get('stop'));
  if(route&&allowed(route)) {
    const index=route.variants.findIndex(v=>v.token===hash.get('v'));
    if(index<0&&hash.has('v')) notify(t('changed'));
    openRoute(route,index,!hash.has('view'));
  }
  if(stop&&[...stop.routes].some(allowed)) openStop(stop,!hash.has('view'));
  installBasemap(map);
  // At continental scales the entire network occupies only a few pixels.
  const regionPoint=L.latLng(38.98,-77.04);
  const marker=L.marker(regionPoint,{
    title:'DMV Transit',
    icon:L.divIcon({className:'region-marker',iconSize:[112,34],iconAnchor:[56,40],html:'DMV Transit'})
  }).on('click',()=>map.setView(regionPoint,9,{animate:false}));
  function updateMarker() {
    if(map.getZoom()<7) marker.addTo(map);
    else marker.remove();
  }
  map.on('zoomend',updateMarker);
  updateMarker();
  map.on('moveend resize',draw);
  map.on('click',e=>{
    const target=hit(e.containerPoint);
    if(target?.ll) openStop(target);
    else if(target) openRoute(target.r,target.r.variants.indexOf(target.v));
    else if(mobile.matches) sheet(document.body.className==='compact'?'':'compact');
  });
  map.on('mousemove',e=>{if(!mobile.matches) $('map').style.cursor=hit(e.containerPoint)?'pointer':'';});
  $('plus').onclick=()=>map.zoomIn();
  $('minus').onclick=()=>map.zoomOut();
  $('home').onclick=()=>{
    place=null;selected=null;previousView=null;
    back();home();
  };
  $('layers').onclick=()=>{
    full=!full;
    $('layers').setAttribute('aria-pressed',full);
    if(full) {mode='all';agency='';selected=place=null;back();}
    draw();
    notify(t(full?'shown':'zoomBus'));
  };
  $('share').onclick=async()=>{
    saveView();
    try {
      await navigator.clipboard.writeText(location.href);
      notify(t('copied'));
    } catch {window.prompt(t('copy'),location.href);}
  };
  $('handle').onclick=()=>sheet(document.body.className==='expanded'?'compact':'expanded');
  $('search').onfocus=()=>sheet('expanded');
  $('search').oninput=listRoutes;
  $('search').onkeydown=e=>{if(e.key==='Enter') $('list').querySelector('button')?.click();};
  $('agency').onchange=e=>{
    agency=e.target.value;
    listRoutes();
    if(agency) {
      const points=stations.filter(s=>s.key===agency).map(s=>s.ll);
      map.fitBounds(points,{padding:[32,48],maxZoom:15,animate:false});
    }
    draw();
  };
  $('info').onclick=()=>$('sources').parentElement.showModal();
  $('close').onclick=()=>$('sources').parentElement.close();
  updateSources();
  if(Object.values(network).some(f=>f.stale)) {
    $('info').style.color='#ba5312';
    notify(t('warning'));
  }
  draw();
}
function updateSources() {
  const summary=t('summary',routes.length,stations.length.toLocaleString(language));
  $('sources').innerHTML=`<p>${summary}</p><p>${t('data')}</p>`+
    Object.values(network).map(f=>`<a target="_blank" rel="noopener" href="${f.url}">${escapeText(f.name)} ↗ <small>${f.stale?t('stale')+' ':''}${f.date}</small></a>`).join('');
}

$('language').onchange=()=>{
  language=$('language').value;
  try {localStorage.setItem(preference,language);} catch { /* Storage disabled. */ }
  translatePage();
  $('note').textContent='';
  if(!map) {
    if($('retry')) showFailure();
    return;
  }
  const state=document.body.className;
  const scroll=document.querySelector('#details .scroll')?.scrollTop||0;
  const listScroll=$('list').scrollTop;
  filters();
  $('list').scrollTop=listScroll;
  if(place) openStop(place,false);
  else if(selected) openRoute(selected,variant,false);
  sheet(state);
  const detail=document.querySelector('#details .scroll');
  if(detail) detail.scrollTop=scroll;
  updateSources();
  draw();
};
function showFailure() {
  $('list').innerHTML=`<p class="empty">${t('failed')}</p><button class="row" id="retry">${t('retry')}</button>`;
  $('retry').onclick=()=>location.reload();
}
async function init() {
  try {
    const data=window.transitData||await fetch('network.json?v=4').then(r=>r.json());
    start(data);
  } catch(error) {
    console.error(error);
    showFailure();
  }
}
init();
