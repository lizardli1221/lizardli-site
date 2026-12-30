'use strict';
const $ = id => document.getElementById(id);
const mobile = matchMedia('(max-width:760px)');
const icons = {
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
for (const id of ['lens','info','home','share','layers']) $(id).insertAdjacentHTML('afterbegin', icon(id));
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const normalize = s => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g,'');
const modes = {rail:'地铁',train:'通勤铁路',bus:'公交'};
const colors = {rail:'#195ec9',marc:'#81469a',vre:'#20508c',bus:'#0083b6',rideon:'#188265',thebus:'#b44b58',fairfax:'#b35b16',art:'#60852f',dash:'#1365b4',cue:'#226c55',commuter:'#824584',loudoun:'#396387',omni:'#2d7479',frederick:'#aa5829',rta:'#507539',vrt:'#5853a3',vango:'#b24a46',calvert:'#247d67'};
const lines = {R:'红线',B:'蓝线',G:'绿线',Y:'黄线',O:'橙线',S:'银线'};
const routes = [], stations = [], byId = new Map();
let network, map, mode='all', agency='', full=false, selected=null, place=null, variant=0;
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
    const type = key==='rail' ? 'rail' : ['marc','vre'].includes(key) ? 'train' : 'bus';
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
      r.paint=type==='rail' ? '#'+r.color : colors[key];
      r.title=type==='rail' ? r.name+' Line · '+lines[r.code] : r.name || r.code;
      if (key==='marc') r.title=r.name.split(' - ')[0].toLowerCase().replace(/^./,s=>s.toUpperCase())+' Line';
      r.search=normalize([r.operator,r.code,r.name,r.title,key==='rail'||key==='bus'?'WMATA':''].join(' '));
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
  const code=r.type==='train'?r.operator:r.code.length>8?'BUS':r.code;
  return `<span class="badge ${round?'round':''}" style="--color:${r.paint};color:${r.code==='Y'||r.code==='S'?'#14283b':'white'}">${escapeText(code)}</span>`;
}
function routeRow(r,transfer=false) {
  const v=r.variants[0];
  const subtitle=r.type==='bus'?r.operator+' · '+v.stops.length+' 站':v.start+' ↔ '+v.end;
  return `<button class="row route ${transfer?'transfer':''}" data-route="${routes.indexOf(r)}">${badge(r)}<span><b>${escapeText(r.title)}</b><small>${escapeText(subtitle)}</small></span>${icon('next',16)}</button>`;
}
function heading(text,n,type) {
  return `<h3>${icon(type==='bus'?'bus':type==='station'?'pin':'rail',16)}${escapeText(text)}<small>${n}</small></h3>`;
}
function listRoutes() {
  query=normalize($('search').value);
  visible=routes.filter(r=>(mode==='all'||r.type===mode)&&(!agency||agency===r.key));
  let matches=visible.filter(r=>r.search.includes(query)||normalize(r.operator+r.code).includes(query));
  let html='';
  if(query) {
    const set=new Set(visible);
    const found=stations.filter(s=>s.search.includes(query)&&[...s.routes].some(r=>set.has(r)));
    found.sort((a,b)=>a.search.indexOf(query)-b.search.indexOf(query));
    matches.sort((a,b)=>Number(normalize(b.code)===query)-Number(normalize(a.code)===query));
    $('total').textContent=matches.length+' 条线路 · '+found.length+' 站';
    html=matches.slice(0,60).map(r=>routeRow(r)).join('');
    if(found.length) html+=heading('站点',found.length,'station');
    for(const s of found.slice(0,80)) {
      html+=`<button class="row station" data-point="${stations.indexOf(s)}">${icon('pin')}<span><b>${escapeText(s.name)}</b><small>${escapeText(network[s.key].name)} · ${s.routes.size} 条线路</small></span>${icon('next',16)}</button>`;
    }
    if(matches.length>60||found.length>80) html+='<p class="empty">结果较多，请输入更完整的名称。</p>';
  } else {
    $('total').textContent=visible.length+' 条线路';
    for(const [key,feed] of Object.entries(network)) {
      const group=visible.filter(r=>r.key===key);
      if(group.length) html+=heading(feed.name,group.length,group[0].type)+group.map(r=>routeRow(r)).join('');
    }
  }
  $('list').innerHTML=html||'<p class="empty">没有匹配的线路或站点。试试其他名称或取消筛选。</p>';
  $('list').scrollTop=0;
}
function filters() {
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.classList.toggle('active',b.dataset.mode===mode);
    b.setAttribute('aria-pressed',b.dataset.mode===mode);
  }
  $('agency').replaceChildren(new Option('所有运营商',''));
  for(const [key,f] of Object.entries(network)) {
    if(routes.some(r=>r.key===key&&(mode==='all'||r.type===mode))) $('agency').add(new Option(f.name,key));
  }
  $('agency').value=agency;
  listRoutes();
}
function details(html) {
  $('browse').hidden=true;
  $('details').hidden=false;
  $('details').innerHTML='<button id="back">'+icon('back',16)+(place&&selected?'返回线路':'返回列表')+'</button>'+html;
  $('back').onclick=back;
}
function openRoute(r,index=0,fit=true) {
  if(!selected&&!place) previousView=view();
  place=null;
  selected=r;
  variant=r.variants[index]?index:0;
  const v=r.variants[variant];
  sheet();
  details(`<div class="summary">${badge(r)}<div><h2>${escapeText(r.title)}</h2><div class="muted">${r.operator} · ${v.stops.length} 站${v.encoded?'':' · 虚线为站点连线'}</div></div></div>
    <div class="direction"><select id="pattern" aria-label="选择行驶方向或支线"></select><button id="reverse" aria-label="切换方向" title="切换方向">${icon('reverse')}</button></div>
    <div class="scroll" style="--color:${r.paint}">${v.stops.map((s,i)=>`<button class="stop" data-stop="${i}">${escapeText(s.name)}</button>`).join('')}</div>`);
  r.variants.forEach((p,i)=>$('pattern').add(new Option('往 '+p.end+' · '+p.stops.length+' 站 · '+p.start+' 发车 ('+(i+1)+')',i)));
  $('pattern').value=variant;
  $('pattern').onchange=e=>openRoute(r,Number(e.target.value));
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
      if(!s.routes.has(r)&&(!nearby.has(r)||distance<nearby.get(r).distance)) nearby.set(r,{distance,other});
    }
  }
  let html=`<div class="summary">${icon('pin',24)}<div><h2>${escapeText(s.name)}</h2><div class="muted">${network[s.key].name}</div></div></div><div class="scroll">${heading('本站线路',s.routes.size,s.type)}`;
  for(const r of s.routes) html+=routeRow(r,true);
  if(nearby.size) html+=heading('附近换乘 · 直线距离 300 米内',nearby.size,'station');
  for(const [r,{distance,other}] of [...nearby].sort((a,b)=>a[1].distance-b[1].distance)) {
    html+=`<button class="row" data-point="${stations.indexOf(other)}">${badge(r)}<span><b>${escapeText(other.name)}</b><small>${r.operator} · ${Math.round(distance)} m</small></span>${icon('next',16)}</button>`;
  }
  details(html+'</div>');
  if(center) map.setView(s.ll,Math.max(16,map.getZoom()),{animate:false});
  draw();
}
function back() {
  if(place&&selected) return openRoute(selected,variant);
  selected=place=null;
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
let dots=[], strokes=[];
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
  const origin=map.getPixelBounds().min;
  const bounds=L.bounds(origin.divideBy(zoom),origin.add(size).divideBy(zoom));
  canvas.width=size.x*scale;
  canvas.height=size.y*scale;
  canvas.style.width=size.x+'px';
  canvas.style.height=size.y+'px';
  L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
  ctx.scale(scale,scale);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  dots=[];
  strokes=[];
  const stops=new Set();
  const active=place?[...place.routes]:selected?[selected]:visible;
  const focus=selected||place;
  const showBus=full||agency||mode==='bus'||z>=13||focus;
  const ordered=active.filter(r=>r.type!=='bus'||showBus).reverse();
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
    if(x<0||x>size.x||y<0||y>size.y) continue;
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
    if(right>size.x||boxes.some(b=>x<b.right+9&&right>b.x-9&&Math.abs(y-b.y)<17)) continue;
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
  const center=map.getCenter();
  const params=new URLSearchParams({view:[center.lat.toFixed(5),center.lng.toFixed(5),map.getZoom()].join(','),mode});
  if(agency) params.set('agency',agency);
  if(full) params.set('all','1');
  if(selected) {params.set('route',selected.id);params.set('v',selected.variants[variant].token);}
  if(place) params.set('stop',place.id);
  history.replaceState(null,'','#'+params);
}
function home() {
  map.setView([38.915,-77.043],mobile.matches?10:11,{animate:false});
}
function start(data,region) {
  network=data;
  prepare();
  const hash=new URLSearchParams(location.hash.slice(1));
  map=L.map('map',{zoomControl:false,zoomAnimation:false,minZoom:7,maxZoom:19,attributionControl:false});
  L.control.attribution({prefix:false}).addTo(map);
  map.attributionControl.addAttribution('<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
  overview(region).addTo(map);
  let loading=false;
  function loadStreets() {
    if(map.getZoom()<13||loading) return;
    loading=true;
    streets().then(layer=>layer.addTo(map)).catch(()=>{
      loading=false;
      notify('街道底图暂时不可用，显示区域地图');
    });
  }
  map.on('zoomend',loadStreets);
  canvas.style.pointerEvents='none';
  map.getPanes().overlayPane.appendChild(canvas);
  home();
  previousView=view();
  const [lat,lon,z]=(hash.get('view')||'').split(',').map(Number);
  if(Math.abs(lat)<85&&Math.abs(lon)<=180&&Number.isInteger(z)) map.setView([lat,lon],z);
  if(Object.hasOwn(modes,hash.get('mode'))) mode=hash.get('mode');
  if(Object.hasOwn(network,hash.get('agency'))) agency=hash.get('agency');
  full=hash.has('all');
  $('layers').setAttribute('aria-pressed',full);
  filters();
  const route=byId.get('r'+hash.get('route'));
  const stop=byId.get('s'+hash.get('stop'));
  if(route) {
    const index=route.variants.findIndex(v=>v.token===hash.get('v'));
    if(index<0) notify('班次已更新，显示该线路的主线');
    openRoute(route,index,false);
  }
  if(stop) openStop(stop,false);
  loadStreets();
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
    notify(full?'已显示全部线路':'放大地图可查看公交线路');
  };
  $('share').onclick=async()=>{
    saveView();
    try {
      await navigator.clipboard.writeText(location.href);
      notify(location.protocol==='file:'?'已复制本地视图地址':'地图链接已复制');
    } catch {window.prompt('复制地图链接',location.href);}
  };
  $('handle').onclick=()=>sheet(document.body.className==='expanded'?'compact':'expanded');
  $('search').onfocus=()=>sheet('expanded');
  $('search').oninput=listRoutes;
  $('search').onkeydown=e=>{if(e.key==='Enter') $('list').querySelector('button')?.click();};
  $('agency').onchange=e=>{agency=e.target.value;listRoutes();draw();};
  $('info').onclick=()=>$('sources').parentElement.showModal();
  $('close').onclick=()=>$('sources').parentElement.close();
  $('sources').innerHTML=`<p>华盛顿都会区 · ${routes.length} 条线路，${stations.length.toLocaleString()} 条站点记录。按快照日起 28 天内的计划班次汇总，包含部分跨区线路。放大至街区可查看公交站点。</p><p>以下日期为各数据源的导入日期。WMATA 和 TheBus 数据经 Mobility Database 获取。虚线代表缺少道路轨迹的站点连线。换乘距离按直线计算。仅供线路查询，请向运营商核对当天班次。</p>`+
    Object.values(network).map(f=>`<a target="_blank" rel="noopener" href="${f.url}">${f.name} ↗ <small>${f.stale?'沿用旧版 ':''}${f.date}</small></a>`).join('');
  if(Object.values(network).some(f=>f.stale)) {
    $('info').style.color='#ba5312';
    notify('部分线路沿用上次数据，详见数据来源');
  }
  draw();
}
async function init() {
  try {
    const data=window.transitData||await fetch('network.json').then(r=>r.json());
    const region=window.regionData||await fetch('region.json').then(r=>r.json());
    start(data,region);
  } catch(error) {
    console.error(error);
    $('list').innerHTML='<p class="empty">无法加载地图，请检查网络并刷新。</p><button class="row" id="retry">重新载入</button>';
    $('retry').onclick=()=>location.reload();
  }
}
init();
