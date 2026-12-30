'use strict';
let bikesOnly=false, userDot=null;
const allowed=r=>!bikesOnly||r.bike==='yes'||r.bike==='limited';

function setupFeatures(hash) {
  bikesOnly=hash.get('bike')==='1';
  $('bikes').innerHTML=bicycleIcon;
  $('bikes').setAttribute('aria-pressed',bikesOnly);
  $('bikes').onclick=()=>{
    bikesOnly=!bikesOnly;
    $('bikes').setAttribute('aria-pressed',bikesOnly);
    filters();
    draw();
    notify(t(bikesOnly?'bikeOnly':'bikeOff'));
  };
  $('locate').onclick=locate;
  $('feedback').onclick=$('report').onclick=feedback;
  for(const button of document.querySelectorAll('[data-close]')) {
    button.onclick=()=>button.closest('dialog').close();
  }
}

function locate() {
  if(!navigator.geolocation) return notify(t('unavailable'));
  $('locate').disabled=true;
  notify(t('locating'));
  navigator.geolocation.getCurrentPosition(({coords})=>{
    $('locate').disabled=false;
    $('note').textContent='';
    const point=L.latLng(coords.latitude,coords.longitude);
    userDot?.remove();
    userDot=L.layerGroup([
      L.circle(point,{radius:coords.accuracy,stroke:false,fillColor:'#1766de',fillOpacity:.12,interactive:false}),
      L.circleMarker(point,{radius:8,color:'white',weight:3,fillColor:'#1766de',fillOpacity:1,interactive:false})
    ]).addTo(map);
    sheet();
    map.setView(point,16,{animate:false});
    draw();
  },error=>{
    $('locate').disabled=false;
    notify(t(error.code===1?'denied':'unavailable'));
  },{timeout:12000,maximumAge:30000,enableHighAccuracy:true});
}

function feedback() {
  $('sources').parentElement.close();
  const context=['DMV Transit',selected&&[selected.operator,selected.code,routeTitle(selected)].join(' · '),
    place&&[network[place.key].name,place.name].join(' · ')].filter(Boolean).join(' / ');
  $('context').textContent=context;
  $('form').showModal();
  const field=$('comment');
  field.focus();
  $('draft').onclick=()=>{
    field.value=field.value.trim();
    if(!field.reportValidity()) return;
    const params=new URLSearchParams({title:context+' — '+t('feedback'),body:context+'\n\n'+field.value});
    window.open('https://github.com/lizardli1221/lizardli-site/issues/new?'+params,'_blank','noopener,noreferrer');
  };
}

// Fetch only the chosen operator. Keep one decoded schedule in memory.
let cached;
async function timetable(key) {
  if(cached?.key===key) return cached.data;
  const response=await fetch('times/'+key+'.bin?v=3&d='+network[key].date);
  if(!response.ok) throw Error('Timetable '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).json();
  cached={key,data};
  return data;
}
function easternNow() {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',
    year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date());
  const p=Object.fromEntries(parts.map(o=>[o.type,o.value]));
  return {date:[p.year,p.month,p.day].join('-'),minute:Number(p.hour)*60+Number(p.minute)};
}
const calendarDay=(date,offset)=>new Date(Date.parse(date)+offset*86400000).toISOString().slice(0,10);
const clockText=minute=>[Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':');

// MARC represents opposite platforms as separate stops. Group the platform
// names for planning, while preserving each train's actual stop IDs on the map.
function stopLabel(route,name) {
  if(route.key!=='marc') return name;
  return name.replace(/ MARC(?: (?:eb|wb|nb|sb))?$/i,'').replace(' MARC Washington',', Washington').replace(' W VA',', WV').replace(' OF ',' of ')
    .replace(/\b[A-Z]{3,}\b/g,w=>w[0]+w.slice(1).toLowerCase());
}
const rawMinute=n=>n==null?null:n<0?-1-n:n;
function localTime(value,offset) {
  if(value==null) return '—';
  const n=rawMinute(value);
  const delta=Math.floor(n/1440)-offset;
  return (value<0?'≈ ':'')+clockText(n%1440)+(delta?' '+(delta>0?'+':'')+delta:'');
}

function tripOptions(route,patterns) {
  const stops=network[route.key].stops;
  const ids=new Set(patterns.flatMap(p=>p[1]));
  const labels=new Map(), groups=new Map(), counts=new Map();
  for(const id of ids) {
    const label=stopLabel(route,stops[id]?.[0]||id);
    const key=route.key==='marc'?label:id;
    groups.set(id,key);
    if(!labels.has(key)) counts.set(label,(counts.get(label)||0)+1);
    labels.set(key,label);
  }
  for(const [key,label] of labels) if(counts.get(label)>1) labels.set(key,label+' · #'+key);
  const lines=patterns.map(([dir,ids,runs])=>({dir,ids,runs,keys:ids.map(id=>groups.get(id))}));
  return {labels,groups,lines};
}
function findRuns(lines,from,to,day) {
  const result=[];
  for(const {ids,dir,keys,runs} of lines) {
    keys.forEach((key,i)=>{
      if(key!==from||i===keys.length-1) return;
      const j=to?keys.indexOf(to,i+1):keys.length-1;
      if(j<0) return;
      for(const [mask,values,arrivals={},flags={},name=''] of runs) {
        if((flags[i]&1)||(to&&(flags[j]&2))) continue;
        const start=rawMinute(values[i]);
        if(start==null) continue;
        // GTFS 25:00 belongs to 01:00 on the following calendar day.
        const offset=Math.floor(start/1440), service=day-offset;
        if(service<0||!(mask & (1<<service))) continue;
        const at=k=>Object.hasOwn(arrivals,k)?arrivals[k]:values[k];
        result.push({minute:start%1440,offset,dir,ids,i,j,values,flags,name,at});
      }
    });
  }
  return result.sort((a,b)=>a.minute-b.minute);
}

let requestId=0;
async function showTimes(route,index) {
  const token=++requestId;
  const from=$('boarding'),to=$('alight'),date=$('day'),runs=$('runs');
  $('lineName').textContent=route.operator+' · '+routeTitle(route);
  from.replaceChildren();
  to.replaceChildren();
  from.disabled=to.disabled=date.disabled=true;
  from.onchange=to.onchange=date.onchange=null;
  date.value=mappedTrip?.date||easternNow().date;
  runs.textContent=t('loadingTimes');
  $('clock').showModal();
  try {
    const table=await timetable(route.key);
    if(token!==requestId) return;
    if(table.estimatedFrom) $('lineName').textContent+=' · '+t('retainedTimes');
    const patterns=table.routes[route.id.slice(route.key.length+1)];
    date.min=calendarDay(table.first,1);
    date.max=calendarDay(table.first,28);
    if(!patterns||date.value>date.max) throw Error('Expired timetable');
    if(date.value<date.min) date.value=date.min;
    const {lines,groups,labels}=tripOptions(route,patterns);
    const label=id=>labels.get(groups.get(id));
    const origins=new Set(lines.flatMap(l=>l.keys.slice(0,-1)));
    const options=keys=>[...keys].sort((a,b)=>labels.get(a).localeCompare(labels.get(b),'en',{numeric:true}))
      .map(k=>new Option(labels.get(k),k));
    from.replaceChildren(...options(origins));
    const keyFor=s=>s&&groups.get(s.id.slice(route.key.length+1));
    const chosen=keyFor(boardingStop);
    const initial=origins.has(chosen)?chosen:keyFor(route.variants[index].stops[0]);
    if(origins.has(initial)) from.value=initial;
    function destinations() {
      const reachable=new Set();
      for(const {keys} of lines) {
        const i=keys.indexOf(from.value);
        if(i>=0) for(const dest of keys.slice(i+1)) reachable.add(dest);
      }
      to.replaceChildren(new Option(t('anyStop'),''),...options(reachable));
    }
    destinations();
    if(mappedTrip?.to&&Array.from(to.options).some(o=>o.value===mappedTrip.to)) to.value=mappedTrip.to;
    function render() {
      const day=(Date.parse(date.value)-Date.parse(table.first))/86400000;
      if(!(day>=1&&day<=28)) {runs.textContent=t('timeError');return;}
      const trips=findRuns(lines,from.value,to.value,day);
      const now=easternNow();
      const next=date.value===now.date?trips.findIndex(trip=>trip.minute>=now.minute):-1;
      runs.innerHTML=trips.map((trip,k)=>{
        const {values,i,j,ids,name,offset,at}=trip;
        const caption=[name,label(ids[0])+' → '+label(ids.at(-1)),t('stopCount',ids.length)].filter(Boolean).join(' · ');
        return '<details><summary class="'+(k===next?'upcoming':'')+'"><span><b>'+
          localTime(values[i],offset)+' → '+localTime(at(j),offset)+'</b><small>'+escapeText(caption)+'</small></span>'+
          (k===next?'<strong>'+t('nextRun')+'</strong>':'')+icon('next',16)+'</summary></details>';
      }).join('')||t('noRuns');
      const rows=Array.from(runs.children);
      rows.forEach((row,k)=>{
        row.ontoggle=()=>{
          if(!row.open) return;
          for(const other of rows) if(other!==row) other.open=false;
          if(row.childElementCount===1) expand(row,trips[k]);
          runs.scrollTop=row.offsetTop;
        };
      });
      runs.scrollTop=rows[next]?.offsetTop||0;
    }
    function expand(row,trip) {
      const {ids,dir,values,at,flags,offset,i,j,name}=trip;
      const times=ids.map((_,k)=>localTime(k===0?values[k]:at(k),offset));
      const detail=document.createElement('section');
      detail.className='timeline';
      detail.style.setProperty('--lineColor',route.paint);
      detail.innerHTML='<div class="columns"><span>'+t('stops')+'</span><span>'+t('arrival')+'</span><span>'+t('depart')+'</span></div>'+
        ids.map((id,k)=>{
          const note=k===0||k===ids.length-1?'':flags[k]===1?t('onlyExit'):flags[k]===2?t('onlyBoard'):'';
          return '<div class="'+(k===i||k===j?'endpoint':k<i||k>j?'outside':'')+'"><span>'+
            escapeText(label(id))+(note?'<small>'+note+'</small>':'')+'</span><time>'+
            (k===0?'—':times[k])+'</time><time>'+(k===ids.length-1?'—':localTime(values[k],offset))+'</time></div>';
        }).join('');
      const match=route.variants.findIndex(v=>v.dir===dir&&v.stops.length===ids.length&&
        v.stops.every((s,k)=>s.id===route.key+':'+ids[k]));
      if(match>=0) {
        const button=document.createElement('button');
        button.textContent=t('showTrip');
        button.onclick=()=>{
          mappedTrip={route,index:match,date:date.value,name:name||localTime(values[i],offset),times,to:to.value};
          boardingStop=route.variants[match].stops[i];
          $('clock').close();
          openRoute(route,match);
          sheet('expanded');
        };
        detail.prepend(button);
      }
      row.append(detail);
    }
    from.onchange=()=>{destinations();render();};
    to.onchange=date.onchange=render;
    from.disabled=to.disabled=date.disabled=false;
    render();
  } catch(error) {
    console.error(error);
    runs.textContent=t('timeError');
  }
}
